import Ionicons from '@expo/vector-icons/Ionicons'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

const GREEN = '#14F195'

export function ArFeatureCamera() {
  const insets = useSafeAreaInsets()
  const [permission, requestPermission] = useCameraPermissions()
  const [ready, setReady] = useState(false)
  const scan = useSharedValue(0)

  useEffect(() => {
    scan.value = withRepeat(withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.quad) }), -1, true)
  }, [scan])

  const scanStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: scan.value * 196 }],
  }))

  if (!permission) {
    return (
      <View className="flex-1 items-center justify-center bg-black">
        <ActivityIndicator color={GREEN} />
      </View>
    )
  }

  if (!permission.granted) {
    return (
      <View className="flex-1 justify-between bg-black px-6" style={{ paddingTop: insets.top + 24 }}>
        <View className="gap-4">
          <View className="h-14 w-14 items-center justify-center rounded-2xl bg-white/10">
            <Ionicons color={GREEN} name="camera-outline" size={28} />
          </View>
          <Text className="text-3xl font-bold text-white">Camera access needed</Text>
          <Text className="text-base leading-6 text-white/60">
            SEEK uses your camera to reveal augmented reality token drops hidden around you.
          </Text>
        </View>
        <Pressable
          onPress={requestPermission}
          className="mb-8 items-center rounded-2xl py-4"
          style={{ backgroundColor: GREEN }}
        >
          <Text className="text-base font-semibold text-black">Enable camera</Text>
        </Pressable>
      </View>
    )
  }

  return (
    <View className="flex-1 bg-black">
      <CameraView style={StyleSheet.absoluteFill} facing="back" onCameraReady={() => setReady(true)} />
      <View pointerEvents="none" style={StyleSheet.absoluteFill} className="bg-black/25" />

      <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
        <View className="h-52 w-52">
          <View className="absolute left-0 top-0 h-8 w-8 rounded-tl-xl border-l-2 border-t-2 border-white/80" />
          <View className="absolute right-0 top-0 h-8 w-8 rounded-tr-xl border-r-2 border-t-2 border-white/80" />
          <View className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-xl border-b-2 border-l-2 border-white/80" />
          <View className="absolute bottom-0 right-0 h-8 w-8 rounded-br-xl border-b-2 border-r-2 border-white/80" />
          <Animated.View style={scanStyle} className="absolute left-2 right-2 top-0">
            <View className="h-0.5 rounded-full" style={{ backgroundColor: GREEN }} />
          </Animated.View>
          <View className="flex-1 items-center justify-center">
            <Ionicons color="rgba(255,255,255,0.85)" name="sparkles-outline" size={28} />
          </View>
        </View>
      </View>

      <View pointerEvents="none" className="absolute left-0 right-0" style={{ top: insets.top + 12 }}>
        <View className="mx-4 flex-row items-center justify-between">
          <Text className="text-2xl font-extrabold tracking-[6px] text-white">SEEK</Text>
          <View className="flex-row items-center gap-2 rounded-full bg-black/50 px-3 py-1.5">
            <View className="h-2 w-2 rounded-full" style={{ backgroundColor: ready ? GREEN : '#F59E0B' }} />
            <Text className="text-xs font-medium text-white/80">{ready ? 'AR ready' : 'Starting AR'}</Text>
          </View>
        </View>
      </View>

      <View className="absolute bottom-0 left-0 right-0 px-5" style={{ paddingBottom: 118 + insets.bottom }}>
        <View className="items-center gap-2">
          <View className="flex-row items-center gap-2 rounded-full bg-black/55 px-4 py-2">
            <Ionicons color={GREEN} name="locate-outline" size={16} />
            <Text className="text-xs font-medium text-white/85">Scanning for nearby drops</Text>
          </View>
          <Text className="text-center text-sm text-white/55">
            Point your camera at the world to reveal collectibles and claim SPL rewards.
          </Text>
        </View>
      </View>
    </View>
  )
}
