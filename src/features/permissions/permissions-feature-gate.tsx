import { useCameraPermissions } from 'expo-camera'
import * as Location from 'expo-location'
import * as Notifications from 'expo-notifications'
import { router } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { ShellUiActionButton } from '@/features/shell/ui/shell-ui-action-button'
import { useWalletConnect } from '@/features/wallet/data-access/use-wallet-connect'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

const GREEN = '#14F195'

function PermissionTextItem({ description, granted, title }: { description: string; granted: boolean; title: string }) {
  return (
    <View className="gap-1">
      <View className="flex-row items-center justify-between">
        <Text className="text-base font-semibold text-white">{title}</Text>
        {granted ? (
          <Text className="text-sm font-semibold" style={{ color: GREEN }}>
            Granted
          </Text>
        ) : null}
      </View>
      <Text className="text-sm leading-5 text-white/50">{description}</Text>
    </View>
  )
}

export function PermissionsFeatureGate() {
  const insets = useSafeAreaInsets()
  const [camera, requestCamera] = useCameraPermissions()
  const [location, requestLocation] = Location.useForegroundPermissions()
  const [notificationsGranted, setNotificationsGranted] = useState(false)
  const connectWallet = useWalletConnect()

  const cameraGranted = camera?.granted === true
  const locationGranted = location?.granted === true
  const allGranted = cameraGranted && locationGranted
  // Permission hooks resolve asynchronously (null while loading). Render a
  // blank splash-matching screen until they settle so already-granted users
  // never see the gate flash on launch.
  const isLoadingPermissions = camera == null || location == null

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

  // No auto-redirect: the user connects their wallet here first, then
  // taps Enter SEEK — everything is ready before moving to /home.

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

  if (isLoadingPermissions) {
    return <View style={{ backgroundColor: '#050505', flex: 1 }} />
  }

  return (
    <View
      className="flex-1 bg-[#050505] px-5"
      style={{ paddingBottom: insets.bottom + 24, paddingTop: insets.top + 24 }}
    >
      <Animated.View entering={FadeIn.duration(500)} className="flex-1 justify-center gap-8">
        <Text className="text-4xl font-extrabold tracking-tight text-white">Before we explore</Text>

        <Animated.View entering={FadeInDown.delay(150).duration(500)} className="gap-6">
          <PermissionTextItem
            description="Scan the world to reveal augmented reality collectibles and claim drops."
            granted={cameraGranted}
            title="Camera"
          />
          <PermissionTextItem
            description="Show nearby drops on the map and anchor your own drop to a place."
            granted={locationGranted}
            title="Location"
          />
          <PermissionTextItem
            description="Get notified when a new drop appears near you."
            granted={notificationsGranted}
            title="Notifications"
          />
        </Animated.View>

        <Text className="text-xs leading-5 text-white/35">
          Camera and location are required to enter SEEK. Notifications are optional. You can change any of this later
          in system settings.
        </Text>
      </Animated.View>

      {connectWallet ? (
        <View style={{ marginBottom: 12 }}>
          <WalletUiConnectButton connect={connectWallet} size="lg">
            Connect Wallet
          </WalletUiConnectButton>
        </View>
      ) : null}

      <ShellUiActionButton disabled={!allGranted} onPress={() => router.replace('/home')}>
        {allGranted ? 'Enter SEEK' : 'Grant camera + location to continue'}
      </ShellUiActionButton>

      {!allGranted ? (
        <View className="mt-3">
          <ShellUiActionButton backgroundColor="#FFFFFF" onPress={() => void requestAll()} textColor="#000000">
            Request permissions
          </ShellUiActionButton>
        </View>
      ) : null}
    </View>
  )
}
