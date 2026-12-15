import type { DeviceMotionTracker } from '@/features/ar/marker/device-motion'
import {
  MarkerPoseSmoother,
  type MarkerIntrinsics,
  type MarkerPoint,
  type PoseUpdateEvidence,
} from '@/features/ar/marker/marker-pose'
import { MarkerSurfaceClassifier, type SurfaceClassification } from '@/features/ar/marker/marker-surface'
import { TEST_MARKER_TARGET, resolveMarkerTarget, type MarkerTarget } from '@/features/ar/marker/marker-target'

export interface QrScanPayload {
  found: boolean
  /** VisionCamera frame orientation ('up' | 'down' | 'left' | 'right'). */
  orientation: string
  /** ML Kit corner points in upright (rotated) image pixels when a marker matched. */
  points: MarkerPoint[] | null
  /** Raw QR payload string of the matched barcode (JS resolves it to a target). */
  payloadValue?: string | null
  /** Column-major 3x3 camera intrinsic matrix in upright frame pixels
   * (iOS only; undefined on Android -> adaptive focal fallback). */
  cameraIntrinsicMatrix?: number[] | null
  /** Mean luma of the frame (0..1) when sampled this frame (~1/sec). */
  sceneBrightness?: number
  /** Raw frame buffer dimensions the points were detected in. */
  sourceHeight: number
  sourceWidth: number
  /** Frame capture timestamp in epoch milliseconds (Android ns / 1e6). */
  timestampMs: number
}

export interface ActiveMarker {
  target: MarkerTarget
  smoother: MarkerPoseSmoother
}

export interface MarkerTrackingChange {
  tracking: boolean
  title?: string
}

/**
 * Bridge between the frame-processor worklet and the JS thread.
 *
 * Worklets cannot reliably capture React refs, so the single Camera screen
 * registers its view size and tracking callback here, and the worklet
 * schedules the module-level `handleQrMarkerScan` via `scheduleOnRN`.
 * There is only one camera screen in the app, so a module-scoped session is
 * sufficient for this milestone.
 *
 * Gyro-free: motion evidence is optional accelerometer-only smoothing hints.
 * If no accelerometer exists either, tracking is purely vision-based.
 */
export const markerSession = {
  /** Wallet-address scan mode (Send flow): bare base58 / solana: QR payloads fire onAddressScanned. */
  addressScanMode: false,
  lastScannedAddress: null as string | null,
  onAddressScanned: null as ((address: string) => void) | null,
  classifier: new MarkerSurfaceClassifier(),
  motionTracker: null as DeviceMotionTracker | null,
  onTrackingChange: null as ((change: MarkerTrackingChange) => void) | null,
  /** EMA-smoothed mean frame luma (0..1); null until first sample. */
  sceneBrightness: null as number | null,
  sensorAssistEnabled: true,
  /** Back-compat primary smoother (test marker / first marker seen). */
  smoother: new MarkerPoseSmoother(),
  tracking: false,
  trackingTitle: undefined as string | undefined,
  viewSize: { height: 0, width: 0 },
  /** Physical device orientation ('up'|'right'|'down'|'left') driving the
   *  camera outputs' targetRotation, fed by `useOrientation('device')`. */
  deviceOrientation: 'up',
}

const smoothersByMarkerId = new Map<string, ActiveMarker>()
let primaryMarkerId: string | null = null
let lastSurface: SurfaceClassification | null = null

export function getActiveMarkers(): ActiveMarker[] {
  return [...smoothersByMarkerId.values()]
}

export function getPrimarySmoother(): MarkerPoseSmoother {
  if (primaryMarkerId) {
    const active = smoothersByMarkerId.get(primaryMarkerId)
    if (active) {
      return active.smoother
    }
  }
  return markerSession.smoother
}

export function getLastSurfaceClassification(): SurfaceClassification | null {
  return lastSurface
}

/** Smoothed mean scene luma (0..1), or null before the first sample. */
export function getSceneBrightness(): number | null {
  return markerSession.sceneBrightness
}

/**
 * Target tone-mapping exposure derived from scene brightness. Phone AE
 * already normalizes the captured frame, so this is a bounded correction
 * toward mid-grey (dark frames get a lift, blown-out frames get pulled
 * down), not a true light estimate (exposure/ISO metadata is unavailable).
 */
export function getSceneExposure(): number {
  const brightness = markerSession.sceneBrightness
  if (brightness === null) {
    return 1.0
  }
  const exposure = 1.0 + (0.42 - brightness) * 0.9
  return Math.min(1.35, Math.max(0.72, exposure))
}

export function getOrCreateMarkerSmoother(target: MarkerTarget): ActiveMarker {
  let active = smoothersByMarkerId.get(target.id)
  if (!active) {
    active = {
      smoother: target.id === TEST_MARKER_TARGET.id ? markerSession.smoother : new MarkerPoseSmoother(),
      target,
    }
    smoothersByMarkerId.set(target.id, active)
  }
  primaryMarkerId = target.id
  return active
}

export function resetMarkerSession() {
  markerSession.smoother.reset()
  markerSession.classifier.reset()
  for (const active of smoothersByMarkerId.values()) {
    active.smoother.reset()
  }
  smoothersByMarkerId.clear()
  // Re-seed primary with the shared test-marker smoother instance.
  smoothersByMarkerId.set(TEST_MARKER_TARGET.id, {
    smoother: markerSession.smoother,
    target: TEST_MARKER_TARGET,
  })
  primaryMarkerId = TEST_MARKER_TARGET.id
  markerSession.tracking = false
  markerSession.trackingTitle = undefined
  markerSession.sceneBrightness = null
  lastSurface = null
}

// Seed the map so getPrimarySmoother() is stable from the first frame.
smoothersByMarkerId.set(TEST_MARKER_TARGET.id, {
  smoother: markerSession.smoother,
  target: TEST_MARKER_TARGET,
})
primaryMarkerId = TEST_MARKER_TARGET.id

function mapCoverPoint(
  point: MarkerPoint,
  sourceWidth: number,
  sourceHeight: number,
  viewWidth: number,
  viewHeight: number,
) {
  const scale = Math.max(viewWidth / sourceWidth, viewHeight / sourceHeight)
  return {
    x: point.x * scale + (viewWidth - sourceWidth * scale) / 2,
    y: point.y * scale + (viewHeight - sourceHeight * scale) / 2,
  }
}

/**
 * Target rotation (clockwise degrees, image coords) the camera outputs are
 * currently driven with. VisionCamera's default `orientationSource='device'`
 * sets every output's `outputOrientation` from the physical device
 * orientation, mapping UP→ROTATION_0, RIGHT→ROTATION_90, DOWN→ROTATION_180,
 * LEFT→ROTATION_270.
 */
function deviceTargetRotationDegrees(deviceOrientation: string): number {
  switch (deviceOrientation) {
    case 'right':
      return 90
    case 'down':
      return 180
    case 'left':
      return 270
    default:
      return 0
  }
}

/**
 * Rotates points clockwise (image coordinate convention) by `degrees`
 * (0/90/180/270) within a `width`×`height` frame, returning the points and
 * the rotated frame dimensions. Used to convert ML Kit points — which live
 * in the space upright relative to the *device* (targetRotation) — into the
 * *display* space the portrait-locked preview shows: rotating the ML Kit
 * point by the target rotation yields its on-screen position.
 */
function rotatePointsClockwise(
  points: MarkerPoint[],
  width: number,
  height: number,
  degrees: number,
): { points: MarkerPoint[]; width: number; height: number } {
  switch (degrees) {
    case 90:
      return {
        points: points.map((point) => ({ x: height - point.y, y: point.x })),
        width: height,
        height: width,
      }
    case 180:
      return {
        points: points.map((point) => ({ x: width - point.x, y: height - point.y })),
        width,
        height,
      }
    case 270:
      return {
        points: points.map((point) => ({ x: point.y, y: width - point.x })),
        width: height,
        height: width,
      }
    default:
      return { points, width, height }
  }
}

/**
 * Transforms a real calibration matrix (column-major, upright frame pixels)
 * into view-pixel intrinsics using the same rotation + cover-map as corners.
 * Returns null for malformed/zero matrices (Android typically has none).
 */
function intrinsicsFromCameraMatrix(
  matrix: number[] | null | undefined,
  uprightWidth: number,
  uprightHeight: number,
  targetDegrees: number,
  viewWidth: number,
  viewHeight: number,
): MarkerIntrinsics | null {
  if (!matrix || matrix.length < 9) {
    return null
  }
  const fx = matrix[0]
  const fy = matrix[4]
  // Column-major K = [fx,0,0, 0,fy,0, cx,cy,1] -> indices: fx=0, fy=4, cx=6, cy=7.
  const principalX = matrix[6]
  const principalY = matrix[7]
  if (!(fx > 0) || !(fy > 0) || !Number.isFinite(principalX) || !Number.isFinite(principalY)) {
    return null
  }

  const rotated = rotatePointsClockwise([{ x: principalX, y: principalY }], uprightWidth, uprightHeight, targetDegrees)
    .points[0]
  const swapped = targetDegrees === 90 || targetDegrees === 270
  const displayWidth = targetDegrees === 90 || targetDegrees === 270 ? uprightHeight : uprightWidth
  const displayHeight = targetDegrees === 90 || targetDegrees === 270 ? uprightWidth : uprightHeight
  const coverScale = Math.max(viewWidth / displayWidth, viewHeight / displayHeight)
  const viewPrincipal = mapCoverPoint(rotated, displayWidth, displayHeight, viewWidth, viewHeight)
  return {
    cx: viewPrincipal.x,
    cy: viewPrincipal.y,
    fx: (swapped ? fy : fx) * coverScale,
    fy: (swapped ? fx : fy) * coverScale,
  }
}

export function handleQrMarkerScan(payload: QrScanPayload) {
  const { viewSize } = markerSession

  if (typeof payload.sceneBrightness === 'number' && Number.isFinite(payload.sceneBrightness)) {
    const clamped = Math.min(1, Math.max(0, payload.sceneBrightness))
    markerSession.sceneBrightness =
      markerSession.sceneBrightness === null
        ? clamped
        : markerSession.sceneBrightness + 0.25 * (clamped - markerSession.sceneBrightness)
  }

  // Wallet-address scan mode (Send "Scan QR"): a bare base58 address or
  // solana:<address> URI payload fires once per distinct address.
  if (markerSession.addressScanMode && payload.found) {
    const raw = (payload.payloadValue ?? '').trim()
    const solanaUri = /^solana:([1-9A-HJ-NP-Za-km-z]{32,44})/.exec(raw)
    const bare = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(raw) ? raw : solanaUri?.[1]
    if (bare && bare !== markerSession.lastScannedAddress) {
      markerSession.lastScannedAddress = bare
      markerSession.onAddressScanned?.(bare)
    }
  }

  // Resolve payload JS-side: worklet stays cheap and registry stays here.
  const target = payload.found && payload.points ? resolveMarkerTarget(payload.payloadValue ?? null) : null

  if (
    target &&
    payload.points &&
    payload.sourceWidth > 0 &&
    payload.sourceHeight > 0 &&
    viewSize.width > 0 &&
    viewSize.height > 0
  ) {
    const active = getOrCreateMarkerSmoother(target)
    const { smoother } = active
    // ML Kit returns corners in the space upright relative to the camera
    // output's targetRotation — which VisionCamera drives from the PHYSICAL
    // device orientation (default `orientationSource='device'`), while the
    // preview sits in a portrait-locked view. So when the phone is rolled,
    // ML Kit points live in a rotated space and must first be rotated by the
    // target rotation into display space; only then does cover-mapping match
    // what the preview shows. (Picking dims from the frame orientation alone
    // gets the size right but leaves the rotation uncompensated.)
    const isSideways = payload.orientation === 'left' || payload.orientation === 'right'
    const uprightWidth = isSideways ? payload.sourceHeight : payload.sourceWidth
    const uprightHeight = isSideways ? payload.sourceWidth : payload.sourceHeight
    const targetDegrees = deviceTargetRotationDegrees(markerSession.deviceOrientation)
    const display = rotatePointsClockwise(payload.points.slice(0, 4), uprightWidth, uprightHeight, targetDegrees)
    const viewPoints = display.points.map((point) =>
      mapCoverPoint(point, display.width, display.height, viewSize.width, viewSize.height),
    )

    const now = Date.now()
    let evidence: PoseUpdateEvidence | undefined
    let gravityCamera: [number, number, number] | null = null
    if (markerSession.sensorAssistEnabled && markerSession.motionTracker) {
      const motion = markerSession.motionTracker.getSnapshot()
      if (motion.available) {
        evidence = { alpha: markerSession.motionTracker.getPoseAlpha(), motionState: motion.state }
        // Android device frame (x right, y up, z out) -> CV camera frame
        // (x right, y down, z forward): flip y and z.
        gravityCamera = [motion.gravity[0], -motion.gravity[1], -motion.gravity[2]]
      }
    }
    // Only trust the frame timestamp when it is plausibly on the same clock.
    if (payload.timestampMs > 0 && Math.abs(now - payload.timestampMs) < 5000) {
      evidence = { ...evidence, frameTimestampMs: payload.timestampMs }
    }
    const intrinsics = intrinsicsFromCameraMatrix(
      payload.cameraIntrinsicMatrix ?? null,
      uprightWidth,
      uprightHeight,
      targetDegrees,
      viewSize.width,
      viewSize.height,
    )
    if (intrinsics) {
      evidence = { ...evidence, intrinsics }
    }
    smoother.update(viewPoints, viewSize.width, viewSize.height, now, evidence)

    // Surface classification (diagnostics + future placement): normal vs
    // gravity. Never forces pose; purely informational.
    const diagnostics = smoother.getDiagnostics(now)
    lastSurface = markerSession.classifier.update(diagnostics.normalCamera, gravityCamera, now)
  }

  // Tracking UI state follows the primary marker.
  const primary = getPrimarySmoother()
  const tracking = primary.isTracking()
  const trackingTitle = tracking
    ? (smoothersByMarkerId.get(primaryMarkerId ?? '')?.target.title ?? undefined)
    : undefined
  if (tracking !== markerSession.tracking || trackingTitle !== markerSession.trackingTitle) {
    markerSession.tracking = tracking
    markerSession.trackingTitle = trackingTitle
    markerSession.onTrackingChange?.({ tracking, title: trackingTitle })
  }
}
