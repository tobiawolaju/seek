import { Camera, useCameraDevice, useCameraPermission, type CameraRef } from 'react-native-vision-camera'
import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'

import { ArUiHint, ArUiScanFrame } from '@/features/ar/ar-ui-hint'
import { MarkerCubeRenderer } from '@/features/ar/marker/marker-cube-renderer'
import { markerSession, resetMarkerSession } from '@/features/ar/marker/marker-session'
import { useQrMarkerDetection } from '@/features/ar/marker/use-qr-marker-detection'
import { HomeUiHeader } from '@/features/home/ui/home-ui-header'
import { m3, m3Shape } from '@/features/shell/data-access/material3'
import { PressableScale } from '@/features/shell/ui/pressable-scale'

const GREEN = '#14F195'

export function ArFeatureCamera({ active = true }: { active?: boolean }) {
  const device = useCameraDevice('back')
  const { canRequestPermission, hasPermission, requestPermission } = useCameraPermission()
  const [tracking, setTracking] = useState(false)
  const frameOutput = useQrMarkerDetection()

  const handleCameraRef = useCallback((ref: CameraRef | null) => {
    markerSession.cameraRef = ref
  }, [])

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
        <HomeUiHeader showImages={false} subtitle="Point. Scan. Collect." title="SEEK" />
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
        <HomeUiHeader showImages={false} subtitle="Point. Scan. Collect." title="SEEK" />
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
        ref={handleCameraRef}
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
      <HomeUiHeader floating showImages={false} subtitle="Point. Scan. Collect." title="SEEK" />
      {tracking ? null : <ArUiScanFrame />}
      <ArUiHint text={tracking ? 'Marker locked' : 'Point at the QR code'} />
    </View>
  )
}
