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
 * `scheduleOnRN`, where `handleQrMarkerScan` cover-maps them from ML Kit's
 * upright image space into preview-view pixels and feeds the pose smoother.
 *
 * Note: ML Kit returns corner points in the rotated (upright) image space,
 * while VisionCamera's `convertFramePointToCameraPoint` expects raw buffer
 * pixels — chaining the two double-rotates the points and offsets the cube,
 * so the conversion is done explicitly in `marker-session.ts` instead.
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
        // Android frame timestamps are nanoseconds since epoch.
        let payload: QrScanPayload = {
          found: false,
          orientation: frame.orientation,
          points: null,
          sourceHeight: 0,
          sourceWidth: 0,
          timestampMs: frame.timestamp / 1e6,
        }

        for (const barcode of barcodes) {
          if (
            barcode.format === 'qr-code' &&
            barcode.rawValue === TEST_MARKER_VALUE &&
            barcode.cornerPoints.length >= 4
          ) {
            payload = {
              found: true,
              orientation: frame.orientation,
              points: barcode.cornerPoints.slice(0, 4).map((point) => ({ x: point.x, y: point.y })),
              sourceHeight: frame.height,
              sourceWidth: frame.width,
              timestampMs: frame.timestamp / 1e6,
            }
            break
          }
        }

        scheduleOnRN(handleQrMarkerScan, payload)
      } catch {
        scheduleOnRN(handleQrMarkerScan, {
          found: false,
          orientation: frame.orientation,
          points: null,
          sourceHeight: 0,
          sourceWidth: 0,
          timestampMs: 0,
        })
      } finally {
        frame.dispose()
      }
    },
  })
}
