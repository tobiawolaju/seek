import { useSyncExternalStore } from 'react'

import {
  createDiscoverableItem,
  toDiscoverableItem,
  type DiscoverableCategory,
  type DiscoverableItem,
  type DiscoverableRecord,
  type NoteReply,
} from '@/features/discovery/data/discoverable-items'
import {
  getDiscoverySourceKind,
  subscribeDiscoverableRecords,
  type DiscoverySourceKind,
} from '@/features/discovery/data/discoverable-data-source'
import {
  addNoteReplyRemote,
  createDiscoverable as createRecordRemote,
  currentWalletUid,
  isFirebaseDiscoveryConfigured,
  saveItem as saveItemRemote,
  unsaveItem as unsaveItemRemote,
  voteOnNoteRemote,
} from '@/features/discovery/data/firebase-discovery-service'

/**
 * Discovery store: public records come from the data source (Firebase RTDB
 * when configured, bundled demo JSON in explicit dev mode), and the
 * current user's interactions live in a separate overlay merged at read
 * time. Screens subscribe via `useDiscoverableItems` and mutate only
 * through the actions below — all updates are immutable, so saves, replies,
 * votes, claims, RSVPs, and redemptions reflect across map, My Engagements,
 * wallet, and popups immediately.
 *
 * Firebase failures surface via `useDiscoveryState()` (status 'error') —
 * the store never silently falls back to bundled data once configured.
 * Remote writes are optimistic: the overlay updates instantly and the
 * Firebase write follows when a verified wallet session exists
 * (`currentWalletUid()`); failures are logged, not hidden.
 */

export type DiscoveryLoadStatus = 'loading' | 'ready' | 'error'

export type DiscoveryState = {
  error: Error | null
  source: DiscoverySourceKind
  status: DiscoveryLoadStatus
}

type UserOverlay = {
  applied: Record<string, boolean>
  claimed: Record<string, boolean>
  localReplies: Record<string, NoteReply[]>
  redeemed: Record<string, boolean>
  rewardClaimed: Record<string, boolean>
  savedAt: Record<string, number>
  votes: Record<string, 'up' | 'down' | undefined>
}

const emptyOverlay = (): UserOverlay => ({
  applied: {},
  claimed: {},
  localReplies: {},
  redeemed: {},
  rewardClaimed: {},
  savedAt: {},
  votes: {},
})

let records: DiscoverableRecord[] = []
let overlay: UserOverlay = emptyOverlay()
let derivedItems: DiscoverableItem[] = []
let metaSnapshot: DiscoveryState = { error: null, source: getDiscoverySourceKind(), status: 'loading' }
let unsubscribe: (() => void) | null = null

const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function setMeta(status: DiscoveryLoadStatus, error: Error | null) {
  metaSnapshot = { error, source: getDiscoverySourceKind(), status }
}

/** Merge one public record with the current user's overlay into a UI item. */
function deriveItem(record: DiscoverableRecord): DiscoverableItem {
  const item = toDiscoverableItem(record, { savedAt: overlay.savedAt[record.id] })

  switch (item.category) {
    case 'spend-spot':
      return item
    case 'geodrop':
      return overlay.claimed[item.id]
        ? { ...item, badge: 'Claimed', metadata: { ...item.metadata, claimStatus: 'claimed' as const } }
        : item
    case 'note': {
      const localReplies = overlay.localReplies[item.id] ?? []
      const appliedVote = overlay.votes[item.id] ?? item.metadata.userVote
      const upvotes = Math.max(
        0,
        item.metadata.upvotes - (item.metadata.userVote === 'up' ? 1 : 0) + (appliedVote === 'up' ? 1 : 0),
      )
      const downvotes = Math.max(
        0,
        item.metadata.downvotes - (item.metadata.userVote === 'down' ? 1 : 0) + (appliedVote === 'down' ? 1 : 0),
      )
      const replyCount = (Number.parseInt(item.amountText, 10) || item.metadata.replies.length) + localReplies.length
      // Fresh "Leave a message" note: the first typed message becomes the
      // note body (title), remaining messages form the thread below it.
      const isFreshNote = item.title === 'New note' && item.metadata.replies.length === 0 && localReplies.length > 0
      return {
        ...item,
        amountText: `${replyCount} replies`,
        title: isFreshNote ? localReplies[0].message : item.title,
        metadata: {
          ...item.metadata,
          downvotes,
          replies: isFreshNote ? localReplies.slice(1) : [...item.metadata.replies, ...localReplies],
          upvotes,
          userVote: appliedVote,
        },
      }
    }
    case 'opportunity':
      return overlay.applied[item.id] ? { ...item, metadata: { ...item.metadata, applied: true } } : item
    case 'seek-points':
      return overlay.rewardClaimed[item.id] ? { ...item, metadata: { ...item.metadata, rewardClaimed: true } } : item
    case 'sponsored':
      return overlay.redeemed[item.id] ? { ...item, metadata: { ...item.metadata, redeemed: true } } : item
    case 'discovery':
      return item
  }
}

function rebuild() {
  derivedItems = records.map(deriveItem)
  emit()
}

function getSnapshot() {
  return derivedItems
}

function getMetaSnapshot() {
  return metaSnapshot
}

export function useDiscoverableItems(): DiscoverableItem[] {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

export function useDiscoveryState(): DiscoveryState {
  return useSyncExternalStore(subscribe, getMetaSnapshot, getMetaSnapshot)
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export type DiscoveryNotice = { message: string; nonce: number }

let discoveryNotice: DiscoveryNotice | null = null
let lastRadiusCheck: { latitude: number; longitude: number } | null = null
let radiusCheckInFlight = false

function getNoticeSnapshot() {
  return discoveryNotice
}

/** Latest auto-discovery toast notice (null until new spots are generated). */
export function useDiscoveryNotice(): DiscoveryNotice | null {
  return useSyncExternalStore(subscribe, getNoticeSnapshot, getNoticeSnapshot)
}

/**
 * 2km radius auto-discovery: when the map center moves >1.5km from the last
 * checked center and fewer than 4 spend-spot/geodrop pins exist within 2km,
 * ask the proxy worker to generate live CoinGecko-enriched pins there,
 * merge them in immediately, and surface a toast notice.
 */
export async function maybeDiscoverAround(latitude: number, longitude: number): Promise<void> {
  if (radiusCheckInFlight) return
  if (lastRadiusCheck && haversineKm(latitude, longitude, lastRadiusCheck.latitude, lastRadiusCheck.longitude) < 1.5) {
    return
  }
  lastRadiusCheck = { latitude, longitude }

  const within2km = records.filter(
    (record) =>
      (record.category === 'spend-spot' || record.category === 'geodrop') &&
      haversineKm(latitude, longitude, record.location.latitude, record.location.longitude) <= 2,
  ).length
  if (within2km >= 4) return

  const proxyUrl = process.env.EXPO_PUBLIC_API_PROXY_URL?.replace(/\/$/, '')
  if (!proxyUrl) return

  radiusCheckInFlight = true
  try {
    const response = await fetch(`${proxyUrl}/api/map/ensure-radius`, {
      body: JSON.stringify({ count: 5, latitude, longitude, radiusKm: 2 }),
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    })
    if (!response.ok) return
    const data = (await response.json()) as { generated?: number; items?: DiscoverableRecord[] }
    const generated = Array.isArray(data.items) ? data.items : []
    if (generated.length === 0) return
    const knownIds = new Set(records.map((record) => record.id))
    const fresh = generated.filter((record) => record && record.id && !knownIds.has(record.id))
    if (fresh.length === 0) return
    records = [...fresh, ...records]
    discoveryNotice = {
      message: 'Discovered live CoinGecko token spots within 2 km · Powered by CoinGecko',
      nonce: Date.now(),
    }
    rebuild()
  } catch {
    // Auto-discovery is best-effort: keep showing current pins silently.
  } finally {
    radiusCheckInFlight = false
  }
}

/** (Re)subscribe to the active data source. Bundled mode resolves synchronously. */
export function retryDiscoveryLoad() {
  unsubscribe?.()
  unsubscribe = null
  setMeta('loading', null)
  emit()
  unsubscribe = subscribeDiscoverableRecords(
    (next) => {
      // Keep locally generated pins visible until the RTDB listener echoes
      // them back (persistence may lag or be denied by rules in demo mode).
      const nextIds = new Set(next.map((record) => record.id))
      const localGenerated = records.filter((record) => record.id.startsWith('gen-') && !nextIds.has(record.id))
      records = [...localGenerated, ...next]
      setMeta('ready', null)
      rebuild()
    },
    (error) => {
      setMeta('error', error)
      emit()
    },
  )
}

function updateOverlay(updater: (current: UserOverlay) => UserOverlay) {
  overlay = updater(overlay)
  rebuild()
}

function remoteWrite(label: string, write: () => Promise<void>) {
  if (!isFirebaseDiscoveryConfigured()) return
  write().catch((error) => console.warn(`[discovery] remote ${label} failed; kept local overlay state`, error))
}

/** Create a fresh record near the map centre (saved by the creator, 0h ago). Returns the new record id. */
export function addItem(category: DiscoverableCategory): string {
  const record = createDiscoverableItem(category)
  records = [record, ...records]
  overlay = { ...overlay, savedAt: { ...overlay.savedAt, [record.id]: Date.now() } }
  remoteWrite('createDiscoverable', () => createRecordRemote(record))
  rebuild()
  return record.id
}

/** Save/unsave an item for the current user. Newly saved items jump to the top of the feed (0h ago). */
export function toggleSaved(id: string) {
  const wasSaved = overlay.savedAt[id] !== undefined
  const savedAt = { ...overlay.savedAt }
  if (wasSaved) {
    delete savedAt[id]
  } else {
    savedAt[id] = Date.now()
  }
  overlay = { ...overlay, savedAt }
  const wallet = currentWalletUid()
  if (wallet) {
    remoteWrite('toggleSaved', () => (wasSaved ? unsaveItemRemote(wallet, id) : saveItemRemote(wallet, id)))
  }
  rebuild()
}

/** Mark a GeoDrop claimed for the current user (GPS flow or confirmed marker scan). */
export function claimGeodrop(id: string) {
  updateOverlay((current) => ({ ...current, claimed: { ...current.claimed, [id]: true } }))
}

/** Append a local reply to a note and bump its reply count. Empty text is ignored. */
export function addNoteReply(noteId: string, message: string) {
  const text = message.trim()
  if (!text) return
  const wallet = currentWalletUid()
  const reply: NoteReply = {
    authorWallet: wallet ?? 'You',
    createdAt: Date.now(),
    id: `${noteId}-local-${Date.now()}`,
    message: text,
    timestampText: 'now',
    updatedAt: Date.now(),
  }
  updateOverlay((current) => ({
    ...current,
    localReplies: { ...current.localReplies, [noteId]: [...(current.localReplies[noteId] ?? []), reply] },
  }))
  if (wallet) {
    remoteWrite('addNoteReply', () => addNoteReplyRemote(noteId, reply))
  }
}

/** Toggle the current user's vote on a note (switching sides moves the vote). */
export function voteOnNote(noteId: string, direction: 'up' | 'down') {
  const next = overlay.votes[noteId] === direction ? undefined : direction
  updateOverlay((current) => ({ ...current, votes: { ...current.votes, [noteId]: next } }))
  const wallet = currentWalletUid()
  if (wallet) {
    remoteWrite('voteOnNote', () => voteOnNoteRemote(noteId, wallet, next ?? null))
  }
}

/** Mark a sponsored offer redeemed for the current user. */
export function redeemSponsored(id: string) {
  updateOverlay((current) => ({ ...current, redeemed: { ...current.redeemed, [id]: true } }))
}

/** Mark an opportunity applied/RSVP'd by the current user. */
export function applyOpportunity(id: string) {
  updateOverlay((current) => ({ ...current, applied: { ...current.applied, [id]: true } }))
}

/** Mark a Seek Points reward claimed by the current user. */
export function claimSeekReward(id: string) {
  updateOverlay((current) => ({ ...current, rewardClaimed: { ...current.rewardClaimed, [id]: true } }))
}

// Kick off the subscription at module load. Bundled dev mode resolves
// synchronously, so first render already has items; Firebase mode starts
// in 'loading' and streams records in.
retryDiscoveryLoad()
