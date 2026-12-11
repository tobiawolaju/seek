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
 * `GEODROP_AR_TEST_001` is reported; its four corners are converted from
 * frame space to camera space in the worklet and handed to JS via
 * `scheduleOnRN`, where `handleQrMarkerScan` converts them to preview-view
 * coordinates and feeds the pose smoother.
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
            payload = {
              cameraPoints: barcode.cornerPoints
                .slice(0, 4)
                .map((point) => frame.convertFramePointToCameraPoint(point)),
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
