import Ionicons from '@expo/vector-icons/Ionicons'
import { useCameraPermissions } from 'expo-camera'
import * as Location from 'expo-location'
import { router } from 'expo-router'
import { useCallback, useEffect } from 'react'
import { Pressable, Text, View } from 'react-native'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

const GREEN = '#14F195'
const PURPLE = '#9945FF'

type PermissionRowProps = {
  description: string
  granted: boolean
  icon: 'camera-outline' | 'navigate-outline'
  onRequest: () => void
  title: string
  tint: string
}

function PermissionRow({ description, granted, icon, onRequest, tint, title }: PermissionRowProps) {
  return (
    <View className="flex-row items-center gap-4 rounded-3xl border border-white/10 bg-white/[0.04] p-4">
      <View className="h-12 w-12 items-center justify-center rounded-2xl" style={{ backgroundColor: `${tint}22` }}>
        <Ionicons color={tint} name={icon} size={24} />
      </View>
      <View className="flex-1 gap-1">
        <Text className="text-base font-semibold text-white">{title}</Text>
        <Text className="text-xs leading-5 text-white/50">{description}</Text>
      </View>
      {granted ? (
        <View className="h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: `${GREEN}22` }}>
          <Ionicons color={GREEN} name="checkmark" size={20} />
        </View>
      ) : (
        <Pressable
          onPress={onRequest}
          className="rounded-full border border-white/15 px-4 py-2 active:opacity-70"
        >
          <Text className="text-sm font-semibold text-white">Allow</Text>
        </Pressable>
      )}
    </View>
  )
}

export function PermissionsFeatureGate() {
  const insets = useSafeAreaInsets()
  const [camera, requestCamera] = useCameraPermissions()
  const [location, requestLocation] = Location.useForegroundPermissions()

  const cameraGranted = camera?.granted === true
  const locationGranted = location?.granted === true
  const allGranted = cameraGranted && locationGranted

  useEffect(() => {
    if (!allGranted) return
    const timeout = setTimeout(() => router.replace('/home'), 400)
    return () => clearTimeout(timeout)
  }, [allGranted])

  const requestAll = useCallback(async () => {
    if (!cameraGranted) {
      await requestCamera()
    }
    if (!locationGranted) {
      await requestLocation()
    }
  }, [cameraGranted, locationGranted, requestCamera, requestLocation])

  return (
    <View className="flex-1 bg-[#050505] px-5" style={{ paddingBottom: insets.bottom + 24, paddingTop: insets.top + 24 }}>
      <Animated.View entering={FadeIn.duration(500)} className="flex-1 justify-center gap-8">
        <View className="gap-3">
          <Text className="text-4xl font-extrabold tracking-tight text-white">Before we explore</Text>
          <Text className="text-base leading-6 text-white/55">
            SEEK works best with two permissions. Each is used only to reveal drops around you.
          </Text>
        </View>

        <Animated.View entering={FadeInDown.delay(150).duration(500)} className="gap-3">
          <PermissionRow
            description="Scan the world to reveal augmented reality collectibles and claim drops."
            granted={cameraGranted}
            icon="camera-outline"
            onRequest={() => requestCamera()}
            tint={GREEN}
            title="Camera"
          />
          <PermissionRow
            description="Show nearby drops on the map and anchor your own drop to a place."
            granted={locationGranted}
            icon="navigate-outline"
            onRequest={() => requestLocation()}
            tint={PURPLE}
            title="Location"
          />
        </Animated.View>

        <Text className="text-xs leading-5 text-white/35">
          You can&apos;t enter SEEK until both permissions are granted. You can change this later in system settings.
        </Text>
      </Animated.View>

      <Pressable
        disabled={!allGranted}
        onPress={() => router.replace('/home')}
        className="items-center rounded-2xl py-4 active:opacity-80"
        style={{ backgroundColor: allGranted ? GREEN : 'rgba(255,255,255,0.08)' }}
      >
        <Text className="text-base font-semibold" style={{ color: allGranted ? '#000000' : 'rgba(255,255,255,0.4)' }}>
          {allGranted ? 'Enter SEEK' : 'Grant both to continue'}
        </Text>
      </Pressable>

      {!allGranted ? (
        <Pressable onPress={requestAll} className="mt-3 items-center py-2 active:opacity-70">
          <Text className="text-sm font-medium" style={{ color: GREEN }}>
            Request both permissions
          </Text>
        </Pressable>
      ) : null}
    </View>
  )
}
