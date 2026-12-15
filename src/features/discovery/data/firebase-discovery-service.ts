import type { DiscoverableRecord, NoteReply } from '@/features/discovery/data/discoverable-items'

/**
 * Stub discovery service: the native Firebase SDK was removed after it
 * broke the Expo 58 Gradle build, so the app serves the explicit bundled
 * seed (see `discoverable-data-source.ts`) and remote writes are disabled.
 * Every remote function fails loudly instead of silently falling back.
 * See git history for the previous @react-native-firebase implementation.
 */

const WEB_UNSUPPORTED =
  'Firebase Realtime Database is native-only (Android/iOS); the web preview uses bundled demo data.'

export function isFirebaseDiscoveryConfigured(): boolean {
  return false
}

export function listenDiscoverables(
  _onRecords: (records: DiscoverableRecord[]) => void,
  onError: (error: Error) => void,
): () => void {
  onError(new Error(WEB_UNSUPPORTED))
  return () => {}
}

export async function fetchDiscoverable(_id: string): Promise<DiscoverableRecord | null> {
  throw new Error(WEB_UNSUPPORTED)
}

export async function createDiscoverable(_record: DiscoverableRecord): Promise<void> {
  throw new Error(WEB_UNSUPPORTED)
}

export async function updateDiscoverable(_id: string, _updates: Partial<DiscoverableRecord>): Promise<void> {
  throw new Error(WEB_UNSUPPORTED)
}

export async function archiveDiscoverable(_id: string): Promise<void> {
  throw new Error(WEB_UNSUPPORTED)
}

export async function saveItem(_walletAddress: string, _itemId: string): Promise<void> {
  throw new Error(WEB_UNSUPPORTED)
}

export async function unsaveItem(_walletAddress: string, _itemId: string): Promise<void> {
  throw new Error(WEB_UNSUPPORTED)
}

export async function fetchSavedItems(_walletAddress: string): Promise<Record<string, { savedAt: number }>> {
  throw new Error(WEB_UNSUPPORTED)
}

export async function addNoteReplyRemote(_noteId: string, _reply: NoteReply): Promise<void> {
  throw new Error(WEB_UNSUPPORTED)
}

export function listenNoteReplies(
  _noteId: string,
  _onReplies: (replies: NoteReply[]) => void,
  onError: (error: Error) => void,
): () => void {
  onError(new Error(WEB_UNSUPPORTED))
  return () => {}
}

export async function voteOnNoteRemote(
  _noteId: string,
  _walletAddress: string,
  _voteType: 'up' | 'down' | null,
): Promise<void> {
  throw new Error(WEB_UNSUPPORTED)
}

export async function fetchUserSeekPoints(
  _walletAddress: string,
): Promise<{ balance: number; level: number; progress: number; streakDays: number } | null> {
  throw new Error(WEB_UNSUPPORTED)
}

export function currentWalletUid(): string | null {
  return null
}
