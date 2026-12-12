import Ionicons from '@expo/vector-icons/Ionicons'
import jsQR from 'jsqr'
import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'

import { ArUiHint, ArUiScanFrame } from '@/features/ar/ar-ui-hint'
import { MarkerCubeRenderer } from '@/features/ar/marker/marker-cube-renderer'
import { MarkerPoseSmoother, type MarkerPoint } from '@/features/ar/marker/marker-pose'
import { TEST_MARKER_VALUE } from '@/features/ar/marker/marker-target'
import { HomeUiHeader } from '@/features/home/ui/home-ui-header'
import { PressableScale } from '@/features/shell/ui/pressable-scale'

const GREEN = '#14F195'
const MAX_DECODE_WIDTH = 960

type CameraStatus = 'denied' | 'loading' | 'ready' | 'unsupported'

function mapVideoPointToView(
  point: MarkerPoint,
  sourceWidth: number,
  sourceHeight: number,
  viewWidth: number,
  viewHeight: number,
) {
  const scale = Math.max(viewWidth / sourceWidth, viewHeight / sourceHeight)
  const offsetX = (viewWidth - sourceWidth * scale) / 2
  const offsetY = (viewHeight - sourceHeight * scale) / 2
  return { x: point.x * scale + offsetX, y: point.y * scale + offsetY }
}

/**
 * Browser camera preview with live QR tracking for fast iteration.
 *
 * Uses getUserMedia + jsQR corner detection feeding the shared pose smoother
 * and cube renderer, so scaling/pose tuning can be done in the web preview
 * (`npm run web`) instead of rebuilding the APK every time. Native builds do
 * not bundle this file; the native path uses VisionCamera + ML Kit instead.
 */
export function ArFeatureCamera({ active = true }: { active?: boolean }) {
  const hostRef = useRef<HTMLElement | null>(null)
  const trackingRef = useRef(false)
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState<CameraStatus>('loading')
  const [tracking, setTracking] = useState(false)
  const [smoother] = useState(() => new MarkerPoseSmoother())

  useEffect(() => {
    if (!active) {
      return
    }

    const host = hostRef.current
    if (!host || !navigator.mediaDevices?.getUserMedia) {
      setStatus('unsupported')
      return
    }

    let cancelled = false
    let frameId = 0
    let stream: MediaStream | null = null

    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    video.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#000'
    host.insertBefore(video, host.firstChild)

    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })

    const loop = () => {
      frameId = requestAnimationFrame(loop)
      if (!ctx || video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) {
        return
      }

      const viewWidth = host.clientWidth
      const viewHeight = host.clientHeight
      if (viewWidth <= 0 || viewHeight <= 0) {
        return
      }

      const downscale = Math.min(1, MAX_DECODE_WIDTH / video.videoWidth)
      const decodeWidth = Math.max(1, Math.round(video.videoWidth * downscale))
      const decodeHeight = Math.max(1, Math.round(video.videoHeight * downscale))
      if (canvas.width !== decodeWidth || canvas.height !== decodeHeight) {
        canvas.width = decodeWidth
        canvas.height = decodeHeight
      }

      try {
        ctx.drawImage(video, 0, 0, decodeWidth, decodeHeight)
        const image = ctx.getImageData(0, 0, decodeWidth, decodeHeight)
        const code = jsQR(image.data, decodeWidth, decodeHeight, { inversionAttempts: 'attemptBoth' })

        if (code && code.data === TEST_MARKER_VALUE) {
          const { location } = code
          const corners = [
            location.topLeftCorner,
            location.topRightCorner,
            location.bottomRightCorner,
            location.bottomLeftCorner,
          ].map((point) => mapVideoPointToView(point, decodeWidth, decodeHeight, viewWidth, viewHeight))
          smoother.update(corners, viewWidth, viewHeight)
        }
      } catch {
        // Transient frame decode errors should not kill the preview loop.
      }

      const isTracking = smoother.isTracking()
      if (isTracking !== trackingRef.current) {
        trackingRef.current = isTracking
        if (!cancelled) {
          setTracking(isTracking)
        }
      }
    }

    navigator.mediaDevices
      .getUserMedia({ audio: false, video: { facingMode: 'environment' } })
      .then(async (mediaStream) => {
        if (cancelled) {
          mediaStream.getTracks().forEach((track) => track.stop())
          return
        }
        stream = mediaStream
        video.srcObject = mediaStream
        await video.play()
        if (cancelled) {
          return
        }
        setStatus('ready')
        frameId = requestAnimationFrame(loop)
      })
      .catch(() => {
        if (!cancelled) {
          setStatus('denied')
        }
      })

    return () => {
      cancelled = true
      cancelAnimationFrame(frameId)
      stream?.getTracks().forEach((track) => track.stop())
      video.srcObject = null
      host.removeChild(video)
      smoother.reset()
      trackingRef.current = false
    }
  }, [active, attempt, smoother])

  if (!active) {
    return <View className="flex-1 bg-black" />
  }

  if (status === 'unsupported' || status === 'denied') {
    return (
      <View className="flex-1 bg-black">
        <HomeUiHeader showImages={false} subtitle="Point. Scan. Collect." title="SEEK" />
        <View className="flex-1 justify-between px-6" style={{ paddingBottom: 96, paddingTop: 8 }}>
          <View className="gap-4">
            <View className="h-14 w-14 items-center justify-center rounded-2xl bg-white/10">
              <Ionicons color={GREEN} name="videocam-outline" size={28} />
            </View>
            <Text className="text-3xl font-bold text-white">
              {status === 'unsupported' ? 'Webcam unavailable here' : 'Camera access needed'}
            </Text>
            <Text className="text-base leading-6 text-white/60">
              {status === 'unsupported'
                ? 'Browser preview needs a webcam on a secure page (https or localhost). Allow camera access, then try again.'
                : 'Allow camera access for this site so SEEK can track the test QR marker in your browser.'}
            </Text>
          </View>
          <PressableScale
            onPress={() => {
              setStatus('loading')
              setAttempt((value) => value + 1)
            }}
            style={{
              alignItems: 'center',
              backgroundColor: GREEN,
              borderRadius: 16,
              paddingVertical: 16,
            }}
          >
            <Text className="text-base font-semibold text-black">Try again</Text>
          </PressableScale>
        </View>
      </View>
    )
  }

  return (
    <View
      className="flex-1 bg-black"
      ref={(node) => {
        hostRef.current = node as unknown as HTMLElement | null
      }}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <MarkerCubeRenderer active={active} smoother={smoother} />
      </View>
      <HomeUiHeader floating showImages={false} subtitle="Point. Scan. Collect." title="SEEK" />
      {status === 'loading' ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={GREEN} />
        </View>
      ) : (
        <>
          {tracking ? null : <ArUiScanFrame />}
          <ArUiHint
            text={
              tracking
                ? 'Marker locked — cube tracking the QR code (browser preview).'
                : `Point your webcam at the ${TEST_MARKER_VALUE} QR code.`
            }
          />
        </>
      )}
    </View>
  )
}
