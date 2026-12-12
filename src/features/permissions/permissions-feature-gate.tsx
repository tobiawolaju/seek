import Ionicons from '@expo/vector-icons/Ionicons'
import { useCameraPermissions } from 'expo-camera'
import * as Location from 'expo-location'
import * as Notifications from 'expo-notifications'
import { router } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { m3, m3Shape } from '@/features/shell/data-access/material3'
import { PressableScale } from '@/features/shell/ui/pressable-scale'

const GREEN = '#14F195'

type PermissionRowProps = {
  description: string
  granted: boolean
  onRequest: () => void
  title: string
}

function PermissionRow({ description, granted, onRequest, title }: PermissionRowProps) {
  return (
    <View className="flex-row items-center gap-4 rounded-3xl border border-white/10 bg-white/[0.04] p-4">
      <View className="flex-1 gap-1">
        <Text className="text-base font-semibold text-white">{title}</Text>
        <Text className="text-xs leading-5 text-white/50">{description}</Text>
      </View>
      {granted ? (
        <View className="h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: `${GREEN}22` }}>
          <Ionicons color={GREEN} name="checkmark" size={20} />
        </View>
      ) : (
        <PressableScale
          onPress={onRequest}
          style={{
            alignItems: 'center',
            backgroundColor: m3.surfaceContainer,
            borderRadius: m3Shape.cornerExtraLarge,
            justifyContent: 'center',
            paddingHorizontal: 16,
            paddingVertical: 8,
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '600' }}>Allow</Text>
        </PressableScale>
      )}
    </View>
  )
}

export function PermissionsFeatureGate() {
  const insets = useSafeAreaInsets()
  const [camera, requestCamera] = useCameraPermissions()
  const [location, requestLocation] = Location.useForegroundPermissions()
  const [notificationsGranted, setNotificationsGranted] = useState(false)

  const cameraGranted = camera?.granted === true
  const locationGranted = location?.granted === true
  const allGranted = cameraGranted && locationGranted

  useEffect(() => {
    let mounted = true
    Notifications.getPermissionsAsync()
      .then((status) => {
        if (mounted && status) {
          setNotificationsGranted(status.granted)
        }
      })
      .catch(() => undefined)
    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    if (!allGranted) return
    const timeout = setTimeout(() => router.replace('/home'), 400)
    return () => clearTimeout(timeout)
  }, [allGranted])

  const requestNotifications = useCallback(async () => {
    try {
      const status = await Notifications.requestPermissionsAsync()
      setNotificationsGranted(status.granted)
    } catch {
      setNotificationsGranted(false)
    }
  }, [])

  const requestAll = useCallback(async () => {
    if (!cameraGranted) {
      await requestCamera()
    }
    if (!locationGranted) {
      await requestLocation()
    }
    if (!notificationsGranted) {
      await requestNotifications()
    }
  }, [cameraGranted, locationGranted, notificationsGranted, requestCamera, requestLocation, requestNotifications])

  return (
    <View
      className="flex-1 bg-[#050505] px-5"
      style={{ paddingBottom: insets.bottom + 24, paddingTop: insets.top + 24 }}
    >
      <Animated.View entering={FadeIn.duration(500)} className="flex-1 justify-center gap-8">
        <View className="gap-3">
          <Text className="text-4xl font-extrabold tracking-tight text-white">Before we explore</Text>
          <Text className="text-base leading-6 text-white/55">
            SEEK works best with these permissions. Each is used only to reveal drops around you and let you know about
            them.
          </Text>
        </View>

        <Animated.View entering={FadeInDown.delay(150).duration(500)} className="gap-3">
          <PermissionRow
            description="Scan the world to reveal augmented reality collectibles and claim drops."
            granted={cameraGranted}
            onRequest={() => void requestCamera()}
            title="Camera"
          />
          <PermissionRow
            description="Show nearby drops on the map and anchor your own drop to a place."
            granted={locationGranted}
            onRequest={() => void requestLocation()}
            title="Location"
          />
          <PermissionRow
            description="Get notified when a new drop appears near you."
            granted={notificationsGranted}
            onRequest={() => void requestNotifications()}
            title="Notifications"
          />
        </Animated.View>

        <Text className="text-xs leading-5 text-white/35">
          Camera and location are required to enter SEEK. Notifications are optional. You can change any of this later
          in system settings.
        </Text>
      </Animated.View>

      <PressableScale
        onPress={allGranted ? () => router.replace('/home') : undefined}
        style={{
          alignItems: 'center',
          backgroundColor: m3.surfaceContainer,
          borderRadius: m3Shape.cornerExtraLarge,
          justifyContent: 'center',
          minHeight: 58,
          opacity: allGranted ? 1 : 0.45,
          paddingHorizontal: 20,
          paddingVertical: 18,
          width: '100%',
        }}
      >
        <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '600' }}>
          {allGranted ? 'Enter SEEK' : 'Grant camera + location to continue'}
        </Text>
      </PressableScale>

      {!allGranted ? (
        <PressableScale
          onPress={() => void requestAll()}
          style={{
            alignItems: 'center',
            backgroundColor: m3.surfaceContainer,
            borderRadius: m3Shape.cornerExtraLarge,
            marginTop: 12,
            justifyContent: 'center',
            minHeight: 58,
            paddingHorizontal: 20,
            paddingVertical: 18,
            width: '100%',
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '600' }}>Request all permissions</Text>
        </PressableScale>
      ) : null}
    </View>
  )
}
