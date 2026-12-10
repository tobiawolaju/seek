import Ionicons from '@expo/vector-icons/Ionicons'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

const GREEN = '#14F195'

export function ArFeatureCamera({ active = true }: { active?: boolean }) {
  const insets = useSafeAreaInsets()
  const [permission, requestPermission] = useCameraPermissions()

  if (!active) {
    return <View className="flex-1 bg-black" />
  }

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
      <CameraView style={StyleSheet.absoluteFill} facing="back" />
    </View>
  )
}
