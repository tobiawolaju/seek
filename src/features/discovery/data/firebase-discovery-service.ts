import { get, getDatabase, onValue, ref, remove, serverTimestamp, set, update } from '@react-native-firebase/database'

import type { DiscoverableRecord, NoteReply } from '@/features/discovery/data/discoverable-items'
import { ensureDemoAuth, getWalletUid } from '@/features/discovery/data/firebase-auth-service'

/**
 * Firebase Realtime Database data-access layer for discovery content.
 * UI components never query Firebase directly — everything goes through
 * this service (or the bundled dev-mode source in
 * `discoverable-data-source.ts`). Uses the modular v27 API
 * (`getDatabase`/`ref`/`onValue`/`get`/`set`/`update`/`remove`).
 *
 * Paths:
 *   /discoverables/{itemId}                 public records (all 6 categories)
 *   /notes/{noteId}/replies/{replyId}       threaded replies
 *   /notes/{noteId}/votes/{walletAddress}   one vote per wallet
 *   /users/{walletAddress}/savedItems/{id}  bookmarks (savedAt)
 *   /users/{walletAddress}/seekPoints       per-user Seek Points totals
 *
 * Requires native Firebase config (`google-services.json`, see
 * `firebase/README.md`) plus an authenticated wallet session for writes
 * (see `firebase-auth-service.ts`). Web uses the `.web.ts` stub instead.
 */

/** Firebase is the live source when a database URL is configured in the build env. */
export function isFirebaseDiscoveryConfigured(): boolean {
  return Boolean(process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL)
}

const refAt = (path: string) => ref(getDatabase(), path)
const serverTimestampValue = () => serverTimestamp()

function recordValues(value: unknown): DiscoverableRecord[] {
  if (!value || typeof value !== 'object') return []
  return Object.values(value as Record<string, DiscoverableRecord>).filter(
    (record) => record && record.status !== 'archived',
  )
}

/** Subscribe to all published discoverable records; returns an unsubscribe function. */
export function listenDiscoverables(
  onRecords: (records: DiscoverableRecord[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onValue(
    refAt('discoverables'),
    (snapshot) => onRecords(recordValues(snapshot.val())),
    (error) => onError(error),
  )
}

/** Fetch one record by id, or null when it does not exist. */
export async function fetchDiscoverable(id: string): Promise<DiscoverableRecord | null> {
  const snapshot = await get(refAt(`discoverables/${id}`))
  const value = snapshot.val() as DiscoverableRecord | null
  return value && value.status !== 'archived' ? value : null
}

/** Create a public record (creatorWallet must be the authenticated wallet uid). */
export async function createDiscoverable(record: DiscoverableRecord): Promise<void> {
  await set(refAt(`discoverables/${record.id}`), {
    ...record,
    createdAt: serverTimestampValue(),
    updatedAt: serverTimestampValue(),
  })
}

/** Partial update of a public record (creators only, enforced by rules). */
export async function updateDiscoverable(id: string, updates: Partial<DiscoverableRecord>): Promise<void> {
  await update(refAt(`discoverables/${id}`), { ...updates, updatedAt: serverTimestampValue() })
}

/** Archive a record (soft delete; preserved for audit, hidden from clients). */
export async function archiveDiscoverable(id: string): Promise<void> {
  await update(refAt(`discoverables/${id}`), { status: 'archived', updatedAt: serverTimestampValue() })
}

/** Save an item for the authenticated wallet user. */
export async function saveItem(walletAddress: string, itemId: string): Promise<void> {
  await set(refAt(`users/${walletAddress}/savedItems/${itemId}`), { savedAt: serverTimestampValue() })
}

/** Remove a saved item for the authenticated wallet user. */
export async function unsaveItem(walletAddress: string, itemId: string): Promise<void> {
  await remove(refAt(`users/${walletAddress}/savedItems/${itemId}`))
}

/** Fetch the authenticated user's saved item ids with their savedAt timestamps. */
export async function fetchSavedItems(walletAddress: string): Promise<Record<string, { savedAt: number }>> {
  const snapshot = await get(refAt(`users/${walletAddress}/savedItems`))
  return (snapshot.val() as Record<string, { savedAt: number }> | null) ?? {}
}

/** Append a reply to a note thread. */
export async function addNoteReplyRemote(noteId: string, reply: NoteReply): Promise<void> {
  await set(refAt(`notes/${noteId}/replies/${reply.id}`), {
    ...reply,
    createdAt: serverTimestampValue(),
    updatedAt: serverTimestampValue(),
  })
}

/** Subscribe to a note's replies, oldest first. Returns an unsubscribe function. */
export function listenNoteReplies(
  noteId: string,
  onReplies: (replies: NoteReply[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onValue(
    refAt(`notes/${noteId}/replies`),
    (snapshot) => {
      const value = snapshot.val() as Record<string, NoteReply> | null
      const replies = value ? Object.values(value) : []
      replies.sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0))
      onReplies(replies)
    },
    (error) => onError(error),
  )
}

/**
 * Cast or clear the authenticated wallet's vote on a note.
 * `null` removes the vote node (toggling the same vote off).
 */
export async function voteOnNoteRemote(
  noteId: string,
  walletAddress: string,
  voteType: 'up' | 'down' | null,
): Promise<void> {
  const databaseRef = refAt(`notes/${noteId}/votes/${walletAddress}`)
  if (voteType === null) {
    await remove(databaseRef)
  } else {
    await set(databaseRef, { voteType, updatedAt: serverTimestampValue() })
  }
}

/** Fetch the per-user Seek Points totals (`/users/{wallet}/seekPoints`). */
export async function fetchUserSeekPoints(
  walletAddress: string,
): Promise<{ balance: number; level: number; progress: number; streakDays: number } | null> {
  const snapshot = await get(refAt(`users/${walletAddress}/seekPoints`))
  return snapshot.val() as { balance: number; level: number; progress: number; streakDays: number } | null
}

/** Convenience: the currently authenticated wallet uid, if any. Kicks off the anonymous demo fallback when Firebase is configured but nobody is signed in yet. */
export function currentWalletUid(): string | null {
  const uid = getWalletUid()
  if (!uid && isFirebaseDiscoveryConfigured()) {
    void ensureDemoAuth().catch(() => undefined)
  }
  return uid
}
