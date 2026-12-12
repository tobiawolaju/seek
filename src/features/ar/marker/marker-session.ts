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
    // ML Kit returns corners in the upright (rotated) image space. Its
    // dimensions are the buffer dimensions, swapped when the frame is
    // sideways (90/270 rotation). Use the frame's own orientation to pick —
    // guessing from the view aspect breaks when the phone is physically
    // rotated. Cover-map those points into view pixels — the same math the
    // working web path uses — instead of chaining VisionCamera frame/camera
    // conversions, which expect raw buffer pixels.
    const isSideways = payload.orientation === 'left' || payload.orientation === 'right'
    const uprightWidth = isSideways ? payload.sourceHeight : payload.sourceWidth
    const uprightHeight = isSideways ? payload.sourceWidth : payload.sourceHeight

    // Temporary rotationdiagnostics: log orientation/dims while rotating.
    debugScanCounter += 1
    if (debugScanCounter % 15 === 0) {
      console.log(
        '[ARDBG]',
        JSON.stringify({
          orientation: payload.orientation,
          p0: payload.points[0],
          source: [payload.sourceWidth, payload.sourceHeight],
          upright: [uprightWidth, uprightHeight],
          view: [viewSize.width, viewSize.height],
        }),
      )
    }
    const viewPoints = payload.points
      .slice(0, 4)
      .map((point) => mapCoverPoint(point, uprightWidth, uprightHeight, viewSize.width, viewSize.height))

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
