import { Camera, useCameraDevice, useCameraPermission, useOrientation } from 'react-native-vision-camera'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'

import { ArSpotCard } from '@/features/ar/ar-spot-card'
import { addItem, useDiscoverableItems } from '@/features/discovery/data/discoverable-store'
import { DropsSelectedSheet } from '@/features/drops/ui/drops-selected-sheet'
import { HomeUiHeader } from '@/features/home/ui/home-ui-header'
import { CoinGeckoAttribution } from '@/features/coingecko/ui/coingecko-attribution'
import { ArUiHint, ArUiScanFrame } from '@/features/ar/ar-ui-hint'
import { deviceMotion } from '@/features/ar/marker/device-motion'
import { MarkerCubeRenderer } from '@/features/ar/marker/marker-cube-renderer'
import { MarkerDiagnosticsOverlay } from '@/features/ar/marker/marker-diagnostics-overlay'
import {
  getActiveMarkers,
  getPrimarySmoother,
  getSceneExposure,
  markerSession,
  resetMarkerSession,
  type MarkerTrackingChange,
} from '@/features/ar/marker/marker-session'
import { useQrMarkerDetection } from '@/features/ar/marker/use-qr-marker-detection'
import { m3, m3Shape } from '@/features/shell/data-access/material3'
import { PressableScale } from '@/features/shell/ui/pressable-scale'

const LOADER_PURPLE = '#8E2DE5'

export function ArFeatureCamera({
  active = true,
  addressScanMode = false,
  onAddressScanned,
  onPayNowVenue,
  onScanComplete,
  onSheetOpenChange,
  onTrackingChange,
  targetGeodropId,
}: {
  active?: boolean
  /** Wallet Send flow: resolve QR payloads as Solana addresses instead of markers. */
  addressScanMode?: boolean
  onAddressScanned?: (address: string) => void
  /** Marker tracking state so the shell can fade the tab bar out while the cube shows. */
  onTrackingChange?: (tracking: boolean) => void
  /** Chat sheet open state (3s FAB hold) so the shell can hide the tab bar. */
  onSheetOpenChange?: (open: boolean) => void
  /** Spend-spot AR card "Pay Now" hands off to the Wallet Send sheet. */
  onPayNowVenue?: (input: {
    mintAddress?: string | null
    recipientWallet: string
    tokenTicker: string
    venueTitle?: string
  }) => void
  /** Pending QR GeoDrop id handed off from the map popup, when scanning to claim. */
  targetGeodropId?: string | null
  onScanComplete?: (geodropId: string) => void
}) {
  const device = useCameraDevice('back')
  const { canRequestPermission, hasPermission, requestPermission } = useCameraPermission()
  const [tracking, setTracking] = useState(false)
  useEffect(() => {
    onTrackingChange?.(tracking)
  }, [onTrackingChange, tracking])
  const [chatId, setChatId] = useState<string | null>(null)
  const [dropHolding, setDropHolding] = useState(false)
  const allItems = useDiscoverableItems()
  const chatItem = chatId ? (allItems.find((item) => item.id === chatId) ?? null) : null
  const [trackingTitle, setTrackingTitle] = useState<string | undefined>(undefined)
  const [showDiagnostics, setShowDiagnostics] = useState(false)
  const [sensorAssist, setSensorAssist] = useState(markerSession.sensorAssistEnabled)
  const frameOutput = useQrMarkerDetection()
  // Physical device orientation — the same source VisionCamera uses to drive
  // camera output targetRotation by default. The marker session needs it to
  // rotate ML Kit points into display space while the phone is rolled.
  const deviceOrientation = useOrientation('device')

  useEffect(() => {
    if (deviceOrientation) {
      markerSession.deviceOrientation = deviceOrientation
    }
  }, [deviceOrientation])

  const handleTrackingChange = useCallback((change: MarkerTrackingChange) => {
    setTracking(change.tracking)
    setTrackingTitle(change.title)
  }, [])

  useEffect(() => {
    markerSession.onTrackingChange = handleTrackingChange
    return () => {
      markerSession.onTrackingChange = null
    }
  }, [handleTrackingChange])

  // Wallet-address scan mode (Send flow): route base58/solana: QR payloads
  // to the wallet tab instead of marker tracking.
  useEffect(() => {
    markerSession.addressScanMode = addressScanMode
    markerSession.onAddressScanned = addressScanMode ? (onAddressScanned ?? null) : null
    if (addressScanMode) markerSession.lastScannedAddress = null
    return () => {
      markerSession.addressScanMode = false
      markerSession.onAddressScanned = null
    }
  }, [addressScanMode, onAddressScanned])

  // Dummy claim validation: a locked marker while a GeoDrop is targeted
  // completes that GeoDrop's claim exactly once.
  const scanCompletedRef = useRef<string | null>(null)
  useEffect(() => {
    if (targetGeodropId && tracking && scanCompletedRef.current !== targetGeodropId) {
      scanCompletedRef.current = targetGeodropId
      onScanComplete?.(targetGeodropId)
    }
  }, [onScanComplete, targetGeodropId, tracking])

  useEffect(() => {
    if (active) {
      resetMarkerSession()
    }
  }, [active])

  // Motion sensors run only while the camera session is live.
  useEffect(() => {
    if (!active || !hasPermission || !device) {
      return
    }
    markerSession.motionTracker = deviceMotion
    void deviceMotion.start()
    return () => {
      markerSession.motionTracker = null
      deviceMotion.stop()
    }
  }, [active, device, hasPermission])

  // Reset the locked-marker hint whenever the tab becomes active again.
  const [wasActive, setWasActive] = useState(active)
  if (active !== wasActive) {
    setWasActive(active)
    if (active) {
      setTracking(false)
      setTrackingTitle(undefined)
    }
  }

  if (!active) {
    return <View className="flex-1 bg-black" />
  }

  if (!hasPermission) {
    return (
      <View className="flex-1 bg-black">
        <View className="flex-1 justify-between px-6" style={{ paddingBottom: 96, paddingTop: 8 }}>
          <View className="gap-4">
            <Text className="text-3xl font-bold text-white">Camera access needed</Text>
            <Text className="text-base leading-6 text-white/60">
              {canRequestPermission
                ? 'SEEK uses your camera to reveal marker-based token drops hidden around you.'
                : 'Camera permission is turned off. Enable it in system Settings to scan markers.'}
            </Text>
          </View>
          {canRequestPermission ? (
            <PressableScale
              onPress={() => void requestPermission()}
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
              <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '600' }}>Enable camera</Text>
            </PressableScale>
          ) : null}
        </View>
      </View>
    )
  }

  if (!device) {
    return (
      <View className="flex-1 bg-black">
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={LOADER_PURPLE} size="large" />
        </View>
      </View>
    )
  }

  return (
    <>
      <Pressable
        className="flex-1 bg-black"
        onLayout={(event) => {
          markerSession.viewSize = {
            height: event.nativeEvent.layout.height,
            width: event.nativeEvent.layout.width,
          }
        }}
      >
        {/* 'compatible' (TextureView) instead of the default SurfaceView ('performance'):
          SurfaceView does not support transforms/layering, so the preview stretched
          during pager swipes and composited poorly under the cube overlay. */}
        <Camera
          style={StyleSheet.absoluteFill}
          device={device}
          implementationMode="compatible"
          isActive={active}
          outputs={[frameOutput]}
          resizeMode="cover"
        />
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <MarkerCubeRenderer active={active} getExposure={getSceneExposure} getMarkers={getActiveMarkers} />
        </View>
        {__DEV__ && showDiagnostics ? (
          <MarkerDiagnosticsOverlay
            assistEnabled={sensorAssist}
            classifier={markerSession.classifier}
            onAssistChange={(enabled) => {
              markerSession.sensorAssistEnabled = enabled
              setSensorAssist(enabled)
            }}
            smoother={getPrimarySmoother()}
            tracker={deviceMotion}
          />
        ) : null}
        {/* __DEV__ only: long-press anywhere toggles the diagnostics overlay. */}
        {__DEV__ ? (
          <Pressable
            onLongPress={() => {
              setShowDiagnostics((value) => !value)
            }}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <ArUiScanFrame visible={!tracking} />
        <CoinGeckoAttribution placement="screen" size="sm" />
        {addressScanMode ? null : <ArSpotCard onPayNowVenue={onPayNowVenue} />}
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
                  ? targetGeodropId
                    ? 'Marker locked — claim ready'
                    : trackingTitle
                      ? `Marker locked · ${trackingTitle}`
                      : 'Marker locked'
                  : targetGeodropId
                    ? 'Point at the QR code to claim'
                    : 'Hold to add item'
          }
        />
      </Pressable>
      <DropsSelectedSheet item={chatItem} onClose={() => setChatId(null)} onVisibilityChange={onSheetOpenChange} />
    </>
  )
}
