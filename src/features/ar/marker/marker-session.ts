import type { DeviceMotionTracker } from '@/features/ar/marker/device-motion'
import { MarkerPoseSmoother, type MarkerPoint, type PoseUpdateEvidence } from '@/features/ar/marker/marker-pose'

export interface QrScanPayload {
  found: boolean
  /** ML Kit corner points in upright (rotated) image pixels when the test QR matched. */
  points: MarkerPoint[] | null
  /** Raw frame buffer dimensions the points were detected in. */
  sourceHeight: number
  sourceWidth: number
}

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
    // ML Kit returns corners in the upright (rotated) image space. The app is
    // portrait-locked, so the upright dimensions are the buffer dimensions
    // sorted portrait-first. Cover-map those points into view pixels — the
    // same math the working web path uses — instead of chaining VisionCamera
    // frame/camera conversions, which expect raw buffer pixels.
    const uprightWidth = Math.min(payload.sourceWidth, payload.sourceHeight)
    const uprightHeight = Math.max(payload.sourceWidth, payload.sourceHeight)
    const viewPoints = payload.points
      .slice(0, 4)
      .map((point) => mapCoverPoint(point, uprightWidth, uprightHeight, viewSize.width, viewSize.height))

    let evidence: PoseUpdateEvidence | undefined
    if (markerSession.sensorAssistEnabled && markerSession.motionTracker) {
      const motion = markerSession.motionTracker.getSnapshot()
      if (motion.available) {
        evidence = { alpha: markerSession.motionTracker.getPoseAlpha(), motionState: motion.state }
      }
    }
    smoother.update(viewPoints, viewSize.width, viewSize.height, Date.now(), evidence)
  }

  const tracking = smoother.isTracking()
  if (tracking !== markerSession.tracking) {
    markerSession.tracking = tracking
    markerSession.onTrackingChange?.(tracking)
  }
}
