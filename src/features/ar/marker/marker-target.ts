// Marker payload registry: QR payload string -> AR content target.
//
// The original GeoDrop Milestone 1 test marker keeps working unchanged.
// Real drops are addressed by a dynamic payload scheme so new drops do not
// need an app release:
//
//   SEEK_AR:<dropId>   e.g. SEEK_AR:drop_42
//
// Detection (native ML Kit / web jsQR) only reports a payload + corners;
// the JS-side session resolves the payload here to decide what to render.

/** The single fixed test marker for the GeoDrop Milestone 1 prototype. */
export const TEST_MARKER_VALUE = 'GEODROP_AR_TEST_001'

/** Dynamic drop markers: `SEEK_AR:<dropId>` (dropId: [A-Za-z0-9_-]{1,64}). */
export const DYNAMIC_MARKER_PREFIX = 'SEEK_AR:'

export type MarkerContentType = 'cube' | 'token' | 'beacon'

export interface MarkerTarget {
  payload: string
  /** Stable session/render key for this marker. */
  id: string
  title: string
  contentType: MarkerContentType
  /** CSS hex color used for token/beacon content accents. */
  accentColor: string
  /** Optional in-scene floating label (spot/drop card anchored to the cube). */
  spotLabel?: { ctaLabel: string; subtitle: string; title: string }
}

export const TEST_MARKER_TARGET: MarkerTarget = {
  accentColor: '#14F195',
  contentType: 'cube',
  id: 'geodrop-test',
  payload: TEST_MARKER_VALUE,
  title: 'GeoDrop test marker',
}

/** Fixed markers shipped with the app. Dynamic `SEEK_AR:` markers are
 * resolved by pattern in {@link resolveMarkerTarget} instead of a table. */
export const MARKER_TARGETS: readonly MarkerTarget[] = [TEST_MARKER_TARGET]

const DYNAMIC_PAYLOAD_PATTERN = /^SEEK_AR:([A-Za-z0-9_-]{1,64})$/

export function resolveMarkerTarget(payload: string | null | undefined): MarkerTarget | null {
  if (!payload) {
    return null
  }

  for (const target of MARKER_TARGETS) {
    if (target.payload === payload) {
      return target
    }
  }

  const match = DYNAMIC_PAYLOAD_PATTERN.exec(payload)
  if (match) {
    const dropId = match[1]
    return {
      accentColor: '#14F195',
      contentType: 'token',
      id: `drop:${dropId}`,
      payload,
      title: 'Token drop',
    }
  }

  return null
}

export function isMarkerPayload(payload: string | null | undefined): boolean {
  return resolveMarkerTarget(payload) !== null
}
