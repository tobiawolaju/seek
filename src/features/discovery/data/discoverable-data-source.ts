import { DISCOVERABLE_ITEMS, type DiscoverableRecord } from '@/features/discovery/data/discoverable-items'
import {
  isFirebaseDiscoveryConfigured,
  listenDiscoverables,
} from '@/features/discovery/data/firebase-discovery-service'

/**
 * Single seam between the store and where public records come from.
 *
 * - Firebase configured (`EXPO_PUBLIC_FIREBASE_DATABASE_URL` set, native):
 *   live RTDB subscription on `/discoverables`. Errors surface to the store
 *   (status 'error') — there is NO silent fallback to bundled data.
 * - Otherwise: explicit bundled dev mode serving the demo records from
 *   `discoverable-items.json`, with a console warning so it is never
 *   mistaken for production data.
 */
export type DiscoverySourceKind = 'firebase' | 'bundled'

export function getDiscoverySourceKind(): DiscoverySourceKind {
  return isFirebaseDiscoveryConfigured() ? 'firebase' : 'bundled'
}

export function subscribeDiscoverableRecords(
  onRecords: (records: DiscoverableRecord[]) => void,
  onError: (error: Error) => void,
): () => void {
  if (isFirebaseDiscoveryConfigured()) {
    return listenDiscoverables(onRecords, onError)
  }
  // Explicit dev/demo mode (not a failure fallback): make noise in dev logs.
  console.warn(
    '[discovery] EXPO_PUBLIC_FIREBASE_DATABASE_URL is not set — serving bundled demo records from discoverable-items.json (dev mode only).',
  )
  onRecords(DISCOVERABLE_ITEMS)
  return () => {}
}
