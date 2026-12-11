import type { CameraRef } from 'react-native-vision-camera'

import { MarkerPoseSmoother, type MarkerPoint } from '@/features/ar/marker/marker-pose'

export interface QrScanPayload {
  /** Camera-space corner points (0..1 across the frame) when the test QR matched. */
  cameraPoints: MarkerPoint[] | null
  found: boolean
}

/**
 * Bridge between the frame-processor worklet and the JS thread.
 *
 * Worklets cannot reliably capture React refs, so the single Camera screen
 * registers its camera ref, view size and tracking callback here, and the
 * worklet schedules the module-level `handleQrMarkerScan` via `scheduleOnRN`.
 * There is only one camera screen in the app, so a module-scoped session is
 * sufficient for this milestone.
 */
export const markerSession = {
  cameraRef: null as CameraRef | null,
  onTrackingChange: null as ((tracking: boolean) => void) | null,
  smoother: new MarkerPoseSmoother(),
  tracking: false,
  viewSize: { height: 0, width: 0 },
}

export function resetMarkerSession() {
  markerSession.smoother.reset()
  markerSession.tracking = false
}

export function handleQrMarkerScan(payload: QrScanPayload) {
  const { cameraRef, smoother, viewSize } = markerSession

  if (payload.found && payload.cameraPoints && cameraRef && viewSize.width > 0 && viewSize.height > 0) {
    try {
      const viewPoints = payload.cameraPoints.slice(0, 4).map((point) => cameraRef.convertCameraPointToViewPoint(point))
      smoother.update(viewPoints, viewSize.width, viewSize.height)
    } catch {
      // Preview not ready yet; the grace period covers transient failures.
    }
  }

  const tracking = smoother.isTracking()
  if (tracking !== markerSession.tracking) {
    markerSession.tracking = tracking
    markerSession.onTrackingChange?.(tracking)
  }
}
