import { useBarcodeScanner, type TargetBarcodeFormat } from 'react-native-vision-camera-barcode-scanner'
import { CommonResolutions, useFrameOutput } from 'react-native-vision-camera'
import { scheduleOnRN } from 'react-native-worklets'

import { handleQrMarkerScan, type QrScanPayload } from '@/features/ar/marker/marker-session'
import { DYNAMIC_MARKER_PREFIX, TEST_MARKER_VALUE } from '@/features/ar/marker/marker-target'

const QR_ONLY_FORMATS: TargetBarcodeFormat[] = ['qr-code']

/** Empty-frame JS callbacks are throttled to this cadence (worklet thread).
 * Found frames always pass through immediately; the JS tracker only needs
 * periodic not-found beats to expire/coast poses and update the UI. */
const EMPTY_CALLBACK_INTERVAL_MS = 120

/** Scene-brightness (mean luma) sampling cadence for lighting/exposure. */
const LUMA_SAMPLE_INTERVAL_MS = 1000
const LUMA_SAMPLE_STEP_PX = 24

/**
 * Live QR detection for AR markers (test marker + dynamic SEEK_AR drops).
 *
 * Runs ML Kit barcode scanning synchronously inside a VisionCamera frame
 * processor (worklet). The first barcode whose payload is a known AR marker
 * (exact test payload or `SEEK_AR:` prefix; full registry resolution happens
 * JS-side in marker-session) has its four corners handed to JS via
 * `scheduleOnRN`, where `handleQrMarkerScan` cover-maps them from ML Kit's
 * upright image space into preview-view pixels and feeds the pose smoother.
 *
 * Real camera intrinsics are requested when the platform delivers them
 * (iOS); on Android the matrix is typically absent and the smoother's
 * adaptive focal estimate is used instead. No gyro is involved anywhere.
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
    enableCameraMatrixDelivery: true,
    pixelFormat: 'yuv',
    // Explicit 720p-class scan resolution: fast on low-end (often gyro-less)
    // devices while keeping corner precision adequate for pose estimation.
    targetResolution: CommonResolutions.HD_16_9,
    onFrame(frame) {
      'worklet'

      try {
        const barcodes = barcodeScanner.scanCodes(frame)
        // Android frame timestamps are nanoseconds since epoch.
        const timestampMs = frame.timestamp / 1e6

        // Occasional mean-luma sample of the Y plane for scene lighting /
        // exposure. Stride-sampled (~1/24px grid, ~1/sec) so cost is negligible;
        // guarded because plane access may be unavailable on some pipelines.
        let sceneBrightness: number | undefined
        const gl = globalThis as { __arLastLumaMs?: number }
        if (!gl.__arLastLumaMs || timestampMs - gl.__arLastLumaMs >= LUMA_SAMPLE_INTERVAL_MS) {
          gl.__arLastLumaMs = timestampMs
          try {
            const plane = frame.getPlanes()?.[0]
            if (plane) {
              const pixels = new Uint8Array(plane.getPixelBuffer())
              const rowBytes = plane.bytesPerRow || frame.width
              let sum = 0
              let count = 0
              for (let y = 0; y < frame.height; y += LUMA_SAMPLE_STEP_PX) {
                const rowBase = y * rowBytes
                for (let x = 0; x < frame.width; x += LUMA_SAMPLE_STEP_PX) {
                  const value = pixels[rowBase + x]
                  if (value !== undefined) {
                    sum += value
                    count++
                  }
                }
              }
              if (count > 0) {
                sceneBrightness = sum / (count * 255)
              }
            }
          } catch {
            sceneBrightness = undefined
          }
        }

        let payload: QrScanPayload | null = null
        for (const barcode of barcodes) {
          if (
            barcode.format === 'qr-code' &&
            barcode.rawValue !== undefined &&
            barcode.rawValue !== null &&
            (barcode.rawValue === TEST_MARKER_VALUE || barcode.rawValue.startsWith(DYNAMIC_MARKER_PREFIX)) &&
            barcode.cornerPoints.length >= 4
          ) {
            payload = {
              cameraIntrinsicMatrix: frame.cameraIntrinsicMatrix ? [...frame.cameraIntrinsicMatrix] : null,
              found: true,
              orientation: frame.orientation,
              payloadValue: barcode.rawValue,
              points: barcode.cornerPoints.slice(0, 4).map((point) => ({ x: point.x, y: point.y })),
              sceneBrightness,
              sourceHeight: frame.height,
              sourceWidth: frame.width,
              timestampMs,
            }
            break
          }
        }

        if (payload) {
          ;(globalThis as { __arLastEmptyCbMs?: number }).__arLastEmptyCbMs = 0
          scheduleOnRN(handleQrMarkerScan, payload)
        } else {
          const g = globalThis as { __arLastEmptyCbMs?: number }
          const lastEmpty = g.__arLastEmptyCbMs ?? 0
          // Brightness samples force a callback so exposure updates even
          // while no marker is in view.
          if (sceneBrightness !== undefined || timestampMs - lastEmpty >= EMPTY_CALLBACK_INTERVAL_MS) {
            g.__arLastEmptyCbMs = timestampMs
            scheduleOnRN(handleQrMarkerScan, {
              found: false,
              orientation: frame.orientation,
              points: null,
              sceneBrightness,
              sourceHeight: 0,
              sourceWidth: 0,
              timestampMs,
            } satisfies QrScanPayload)
          }
        }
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
