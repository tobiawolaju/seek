import { useBarcodeScanner, type TargetBarcodeFormat } from 'react-native-vision-camera-barcode-scanner'
import { useFrameOutput } from 'react-native-vision-camera'
import { scheduleOnRN } from 'react-native-worklets'

import { handleQrMarkerScan, type QrScanPayload } from '@/features/ar/marker/marker-session'
import { TEST_MARKER_VALUE } from '@/features/ar/marker/marker-target'

const QR_ONLY_FORMATS: TargetBarcodeFormat[] = ['qr-code']

/**
 * Live QR detection for the fixed GeoDrop test marker.
 *
 * Runs ML Kit barcode scanning synchronously inside a VisionCamera frame
 * processor (worklet). Only a QR code whose payload is exactly
 * `GEODROP_AR_TEST_001` is reported; its four corners are handed to JS via
 * `scheduleOnRN`, where `handleQrMarkerScan` converts them to preview-view
 * coordinates and feeds the pose smoother.
 *
 * Coordinate spaces: ML Kit returns corner points in the rotated (upright)
 * image space, while VisionCamera's `convertFramePointToCameraPoint` expects
 * raw buffer pixels — feeding ML Kit points into it rotates them twice and
 * offsets the cube. Instead, normalize the upright points by the upright
 * dimensions (swapped when the frame is sideways) to get sensor/camera
 * coordinates directly, which `convertCameraPointToViewPoint` consumes.
 */
export function useQrMarkerDetection() {
  const barcodeScanner = useBarcodeScanner({ barcodeFormats: QR_ONLY_FORMATS })

  return useFrameOutput({
    dropFramesWhileBusy: true,
    pixelFormat: 'yuv',
    onFrame(frame) {
      'worklet'

      try {
        const barcodes = barcodeScanner.scanCodes(frame)
        let payload: QrScanPayload = { cameraPoints: null, found: false }

        for (const barcode of barcodes) {
          if (
            barcode.format === 'qr-code' &&
            barcode.rawValue === TEST_MARKER_VALUE &&
            barcode.cornerPoints.length >= 4
          ) {
            const isSideways = frame.orientation === 'left' || frame.orientation === 'right'
            const uprightWidth = isSideways ? frame.height : frame.width
            const uprightHeight = isSideways ? frame.width : frame.height
            payload = {
              cameraPoints: barcode.cornerPoints.slice(0, 4).map((point) => ({
                x: point.x / uprightWidth,
                y: point.y / uprightHeight,
              })),
              found: true,
            }
            break
          }
        }

        scheduleOnRN(handleQrMarkerScan, payload)
      } catch {
        scheduleOnRN(handleQrMarkerScan, { cameraPoints: null, found: false })
      } finally {
        frame.dispose()
      }
    },
  })
}
