import type { DeviceMotionTracker } from '@/features/ar/marker/device-motion'
import { MarkerPoseSmoother, type MarkerPoint, type PoseUpdateEvidence } from '@/features/ar/marker/marker-pose'

export interface QrScanPayload {
  found: boolean
  /** VisionCamera frame orientation ('up' | 'down' | 'left' | 'right'). */
  orientation: string
  /** ML Kit corner points in upright (rotated) image pixels when the test QR matched. */
  points: MarkerPoint[] | null
  /** Raw frame buffer dimensions the points were detected in. */
  sourceHeight: number
  sourceWidth: number
  /** Frame capture timestamp in epoch milliseconds (Android ns / 1e6). */
  timestampMs: number
}

let debugScanCounter = 0

/**
 * Bridge between the frame-processor worklet and the JS thread.
 *
 * Worklets cannot reliably capture React refs, so the single Camera screen
 * registers its view size and tracking callback here, and the worklet
 * schedules the module-level `handleQrMarkerScan` via `scheduleOnRN`.
 * There is only one camera screen in the app, so a module-scoped session is
 * sufficient for this milestone.
 */
export const markerSession = {
  motionTracker: null as DeviceMotionTracker | null,
  onTrackingChange: null as ((tracking: boolean) => void) | null,
  sensorAssistEnabled: true,
  smoother: new MarkerPoseSmoother(),
  tracking: false,
  viewSize: { height: 0, width: 0 },
  /** Physical device orientation ('up'|'right'|'down'|'left') driving the
   *  camera outputs' targetRotation, fed by `useOrientation('device')`. */
  deviceOrientation: 'up',
}

export function resetMarkerSession() {
  markerSession.smoother.reset()
  markerSession.tracking = false
}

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

let lastDebugOrientationKey = ''

export function handleQrMarkerScan(payload: QrScanPayload) {
  const { smoother, viewSize } = markerSession

  if (
    payload.found &&
    payload.points &&
    payload.sourceWidth > 0 &&
    payload.sourceHeight > 0 &&
    viewSize.width > 0 &&
    viewSize.height > 0
  ) {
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
    const rawPoints = payload.points.slice(0, 4)
    const display = rotatePointsClockwise(rawPoints, uprightWidth, uprightHeight, targetDegrees)

    // Temporary rotation diagnostics: log whenever the orientation state
    // changes (plus a slow heartbeat) while verifying rolled registration.
    debugScanCounter += 1
    const orientationKey = `${payload.orientation}|${markerSession.deviceOrientation}|${targetDegrees}`
    if (orientationKey !== lastDebugOrientationKey || debugScanCounter % 120 === 0) {
      lastDebugOrientationKey = orientationKey
      console.log(
        '[ARDBG]',
        JSON.stringify({
          orientation: payload.orientation,
          deviceOrientation: markerSession.deviceOrientation,
          targetDegrees,
          source: [payload.sourceWidth, payload.sourceHeight],
          upright: [uprightWidth, uprightHeight],
          display: [display.width, display.height],
          view: [viewSize.width, viewSize.height],
          raw: rawPoints,
          displayPoints: display.points,
        }),
      )
    }
    const viewPoints = display.points.map((point) =>
      mapCoverPoint(point, display.width, display.height, viewSize.width, viewSize.height),
    )

    const now = Date.now()
    let evidence: PoseUpdateEvidence | undefined
    if (markerSession.sensorAssistEnabled && markerSession.motionTracker) {
      const motion = markerSession.motionTracker.getSnapshot()
      if (motion.available) {
        evidence = { alpha: markerSession.motionTracker.getPoseAlpha(), motionState: motion.state }
      }
    }
    // Only trust the frame timestamp when it is plausibly on the same clock.
    if (payload.timestampMs > 0 && Math.abs(now - payload.timestampMs) < 5000) {
      evidence = { ...evidence, frameTimestampMs: payload.timestampMs }
    }
    smoother.update(viewPoints, viewSize.width, viewSize.height, now, evidence)
  }

  const tracking = smoother.isTracking()
  if (tracking !== markerSession.tracking) {
    markerSession.tracking = tracking
    markerSession.onTrackingChange?.(tracking)
  }
}
