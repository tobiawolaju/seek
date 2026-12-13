import { Camera, useCameraDevice, useCameraPermission, useOrientation } from 'react-native-vision-camera'
import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'

import { ArUiHint, ArUiScanFrame } from '@/features/ar/ar-ui-hint'
import { deviceMotion } from '@/features/ar/marker/device-motion'
import { MarkerCubeRenderer } from '@/features/ar/marker/marker-cube-renderer'
import { MarkerDiagnosticsOverlay } from '@/features/ar/marker/marker-diagnostics-overlay'
import { markerSession, resetMarkerSession } from '@/features/ar/marker/marker-session'
import { MarkerSurfaceClassifier } from '@/features/ar/marker/marker-surface'
import { useQrMarkerDetection } from '@/features/ar/marker/use-qr-marker-detection'
import { m3, m3Shape } from '@/features/shell/data-access/material3'
import { PressableScale } from '@/features/shell/ui/pressable-scale'

const GREEN = '#14F195'

export function ArFeatureCamera({ active = true }: { active?: boolean }) {
  const device = useCameraDevice('back')
  const { canRequestPermission, hasPermission, requestPermission } = useCameraPermission()
  const [tracking, setTracking] = useState(false)
  const [showDiagnostics, setShowDiagnostics] = useState(false)
  const [assistEnabled, setAssistEnabled] = useState(markerSession.sensorAssistEnabled)
  const [surfaceClassifier] = useState(() => new MarkerSurfaceClassifier())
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

  const handleTrackingChange = useCallback((nextTracking: boolean) => {
    setTracking(nextTracking)
  }, [])

  useEffect(() => {
    markerSession.onTrackingChange = handleTrackingChange
    return () => {
      markerSession.onTrackingChange = null
    }
  }, [handleTrackingChange])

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

  const handleAssistChange = useCallback((enabled: boolean) => {
    markerSession.sensorAssistEnabled = enabled
    setAssistEnabled(enabled)
  }, [])

  // Reset the locked-marker hint whenever the tab becomes active again.
  const [wasActive, setWasActive] = useState(active)
  if (active !== wasActive) {
    setWasActive(active)
    if (active) {
      setTracking(false)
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
          <ActivityIndicator color={GREEN} />
        </View>
      </View>
    )
  }

  return (
    <View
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
        <MarkerCubeRenderer active={active} smoother={markerSession.smoother} />
      </View>
      <ArUiScanFrame visible={!tracking} />
      <ArUiHint text={tracking ? 'Marker locked' : 'Point at the QR code'} />
      <View style={{ position: 'absolute', right: 12, top: 56 }}>
        <PressableScale
          onPress={() => setShowDiagnostics((value) => !value)}
          style={{
            alignItems: 'center',
            backgroundColor: 'rgba(0,0,0,0.55)',
            borderRadius: 999,
            justifyContent: 'center',
            paddingHorizontal: 14,
            paddingVertical: 8,
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600' }}>
            {showDiagnostics ? 'Hide diagnostics' : 'Diagnostics'}
          </Text>
        </PressableScale>
      </View>
      {showDiagnostics ? (
        <MarkerDiagnosticsOverlay
          assistEnabled={assistEnabled}
          classifier={surfaceClassifier}
          onAssistChange={handleAssistChange}
          smoother={markerSession.smoother}
          tracker={deviceMotion}
        />
      ) : null}
    </View>
  )
}
