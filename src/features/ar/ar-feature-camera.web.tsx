import jsQR from 'jsqr'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'

import { findNearestSpot } from '@/features/ar/ar-spot-card'
import { DropsSelectedSheet } from '@/features/drops/ui/drops-selected-sheet'
import { HomeUiHeader } from '@/features/home/ui/home-ui-header'
import { addItem, claimGeodrop, useDiscoverableItems } from '@/features/discovery/data/discoverable-store'
import { CoinGeckoAttribution } from '@/features/coingecko/ui/coingecko-attribution'
import { ArUiHint, ArUiScanFrame } from '@/features/ar/ar-ui-hint'
import { MarkerCubeRenderer } from '@/features/ar/marker/marker-cube-renderer'
import { MarkerPoseSmoother, type MarkerPoint } from '@/features/ar/marker/marker-pose'
import { TEST_MARKER_TARGET, TEST_MARKER_VALUE } from '@/features/ar/marker/marker-target'
import { m3, m3Shape } from '@/features/shell/data-access/material3'
import { PressableScale } from '@/features/shell/ui/pressable-scale'

const LOADER_PURPLE = '#8E2DE5'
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
export function ArFeatureCamera({
  active = true,
  addressScanMode = false,
  onAddressScanned,
  onPayNowVenue,
  onSheetOpenChange,
  onTrackingChange,
}: {
  active?: boolean
  /** Wallet Send flow: resolve QR payloads as Solana addresses instead of markers. */
  addressScanMode?: boolean
  onAddressScanned?: (address: string) => void
  onSheetOpenChange?: (open: boolean) => void
  onTrackingChange?: (tracking: boolean) => void
  onPayNowVenue?: (input: {
    mintAddress?: string | null
    recipientWallet: string
    tokenTicker: string
    venueTitle?: string
  }) => void
}) {
  const hostRef = useRef<HTMLElement | null>(null)
  const trackingRef = useRef(false)
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState<CameraStatus>('loading')
  const [tracking, setTracking] = useState(false)
  useEffect(() => {
    onTrackingChange?.(tracking)
  }, [onTrackingChange, tracking])
  const [smoother] = useState(() => new MarkerPoseSmoother())
  const items = useDiscoverableItems()
  const nearest = findNearestSpot(items)
  const [chatId, setChatId] = useState<string | null>(null)
  const [dropHolding, setDropHolding] = useState(false)
  const chatItem = chatId ? (items.find((item) => item.id === chatId) ?? null) : null
  const nearestIntel = nearest?.tokenIntel
  const spotLabel = useMemo(() => {
    if (!nearest) return undefined
    const isSpend = nearest.category === 'spend-spot'
    return {
      ctaLabel: isSpend
        ? 'Pay Now'
        : nearest.category === 'geodrop' && nearest.metadata.kind === 'qr-marker'
          ? 'Point to Claim'
          : 'Pick Up Drop',
      subtitle: isSpend
        ? `★ ${nearestIntel?.starRating ?? '—'} · Audit: ${nearestIntel?.auditScore ?? '—'}/100 · ${nearestIntel?.ticker ?? ''}`
        : `${nearest.amountText} · ${nearest.valueText}`,
      title: nearestIntel?.buildingName ?? nearest.title,
    }
  }, [nearest, nearestIntel])
  const handleCardPress = useCallback(() => {
    if (!nearest) return
    if (nearest.category === 'spend-spot') {
      onPayNowVenue?.({
        mintAddress: nearestIntel?.mintAddress ?? null,
        recipientWallet: nearest.creatorWallet,
        tokenTicker: nearestIntel?.ticker ?? 'SOL',
        venueTitle: nearestIntel?.buildingName ?? nearest.title,
      })
    } else if (nearest.category === 'geodrop' && nearest.metadata.kind === 'gps') {
      claimGeodrop(nearest.id)
    }
  }, [nearest, nearestIntel, onPayNowVenue])
  const addressScanRef = useRef(addressScanMode)
  const onAddressScannedRef = useRef(onAddressScanned)
  const lastScannedRef = useRef<string | null>(null)

  useEffect(() => {
    addressScanRef.current = addressScanMode
    onAddressScannedRef.current = onAddressScanned
    if (addressScanMode) lastScannedRef.current = null
  }, [addressScanMode, onAddressScanned])
  const getMarkers = useCallback(
    () => [{ smoother, target: { ...TEST_MARKER_TARGET, spotLabel } }],
    [smoother, spotLabel],
  )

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

        if (addressScanRef.current && code) {
          const raw = code.data.trim()
          const solanaUri = /^solana:([1-9A-HJ-NP-Za-km-z]{32,44})/.exec(raw)
          const bare = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(raw) ? raw : solanaUri?.[1]
          if (bare && bare !== lastScannedRef.current) {
            lastScannedRef.current = bare
            onAddressScannedRef.current?.(bare)
          }
        } else if (code && code.data === TEST_MARKER_VALUE) {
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
        <View className="flex-1 justify-between px-6" style={{ paddingBottom: 96, paddingTop: 8 }}>
          <View className="gap-4">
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
              backgroundColor: m3.surfaceContainer,
              borderRadius: m3Shape.cornerExtraLarge,
              justifyContent: 'center',
              minHeight: 58,
              paddingHorizontal: 20,
              paddingVertical: 18,
            }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '600' }}>Try again</Text>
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
      <View style={StyleSheet.absoluteFill}>
        <MarkerCubeRenderer active={active} getMarkers={getMarkers} onCardPress={handleCardPress} />
      </View>
      {status === 'loading' ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={LOADER_PURPLE} size="large" />
        </View>
      ) : (
        <>
          <ArUiScanFrame visible={!tracking} />
          <CoinGeckoAttribution placement="screen" size="sm" />

          {dropHolding || chatId ? <HomeUiHeader floating title={chatId ? 'New message' : 'Adding item'} /> : null}
          <ArUiHint
            compact={dropHolding}
            docked={tracking}
            onHoldComplete={
              addressScanMode
                ? undefined
                : () => {
                    const id = addItem('note')
                    setChatId(id)
                  }
            }
            onHoldingChange={setDropHolding}
            text={
              addressScanMode
                ? 'Point at a wallet QR code'
                : dropHolding
                  ? 'Point the camera to where you want to add the item'
                  : tracking
                    ? 'Marker locked'
                    : 'Hold to add item'
            }
          />
        </>
      )}
      <DropsSelectedSheet item={chatItem} onClose={() => setChatId(null)} onVisibilityChange={onSheetOpenChange} />
    </View>
  )
}
