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
      return {
        ...item,
        amountText: `${replyCount} replies`,
        metadata: {
          ...item.metadata,
          downvotes,
          replies: [...item.metadata.replies, ...localReplies],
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

/** (Re)subscribe to the active data source. Bundled mode resolves synchronously. */
export function retryDiscoveryLoad() {
  unsubscribe?.()
  unsubscribe = null
  setMeta('loading', null)
  emit()
  unsubscribe = subscribeDiscoverableRecords(
    (next) => {
      records = next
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

/** Create a fresh record near the map centre (saved by the creator, 0h ago). */
export function addItem(category: DiscoverableCategory) {
  const record = createDiscoverableItem(category)
  records = [record, ...records]
  overlay = { ...overlay, savedAt: { ...overlay.savedAt, [record.id]: Date.now() } }
  remoteWrite('createDiscoverable', () => createRecordRemote(record))
  rebuild()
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
