import Ionicons from '@expo/vector-icons/Ionicons'
import { isARSupportedOnDevice, ViroARSceneNavigator } from '@reactvision/react-viro'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'

import { ArFloorScene } from '@/features/ar/ar-floor-scene'
import { ArUiHint } from '@/features/ar/ar-ui-hint'
import { HomeUiHeader } from '@/features/home/ui/home-ui-header'
import { PressableScale } from '@/features/shell/ui/pressable-scale'

const GREEN = '#14F195'

export function ArFeatureCamera({ active = true }: { active?: boolean }) {
  const [permission, requestPermission] = useCameraPermissions()
  const [arSupported, setArSupported] = useState<boolean | null>(null)

  useEffect(() => {
    if (!active || !permission?.granted) {
      return
    }

    let mounted = true

    isARSupportedOnDevice()
      .then(({ isARSupported }) => {
        if (mounted) {
          setArSupported(isARSupported)
        }
      })
      .catch(() => {
        if (mounted) {
          setArSupported(false)
        }
      })

    return () => {
      mounted = false
    }
  }, [active, permission?.granted])

  if (!active) {
    return <View className="flex-1 bg-black" />
  }

  if (!permission) {
    return (
      <View className="flex-1 bg-black">
        <HomeUiHeader showImages={false} subtitle="Point. Scan. Collect." title="SEEK" />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={GREEN} />
        </View>
      </View>
    )
  }

  if (!permission.granted) {
    return (
      <View className="flex-1 bg-black">
        <HomeUiHeader showImages={false} subtitle="Point. Scan. Collect." title="SEEK" />
        <View className="flex-1 justify-between px-6" style={{ paddingBottom: 96, paddingTop: 8 }}>
          <View className="gap-4">
            <View className="h-14 w-14 items-center justify-center rounded-2xl bg-white/10">
              <Ionicons color={GREEN} name="camera-outline" size={28} />
            </View>
            <Text className="text-3xl font-bold text-white">Camera access needed</Text>
            <Text className="text-base leading-6 text-white/60">
              SEEK uses your camera to reveal augmented reality token drops hidden around you.
            </Text>
          </View>
          <PressableScale
            onPress={() => void requestPermission()}
            style={{
              alignItems: 'center',
              backgroundColor: GREEN,
              borderRadius: 16,
              paddingVertical: 16,
            }}
          >
            <Text className="text-base font-semibold text-black">Enable camera</Text>
          </PressableScale>
        </View>
      </View>
    )
  }

  if (arSupported === null) {
    return (
      <View className="flex-1 bg-black">
        <HomeUiHeader showImages={false} subtitle="Point. Scan. Collect." title="SEEK" />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={GREEN} />
        </View>
      </View>
    )
  }

  if (arSupported) {
    return (
      <View className="flex-1 bg-black">
        <ViroARSceneNavigator initialScene={{ scene: ArFloorScene }} style={styles.scene} />
        <HomeUiHeader floating showImages={false} subtitle="Point. Scan. Collect." title="SEEK" />
        <ArUiHint text="Move your phone slowly to find the floor. A purple pad appears when it locks on." />
      </View>
    )
  }

  return (
    <View className="flex-1 bg-black">
      <CameraView style={StyleSheet.absoluteFill} facing="back" />
      <HomeUiHeader floating showImages={false} subtitle="Point. Scan. Collect." title="SEEK" />
      <ArUiHint text="ARCore isn't available here. Install/update Google Play Services for AR to enable floor detection." />
    </View>
  )
}

const styles = StyleSheet.create({
  scene: {
    flex: 1,
  },
})
