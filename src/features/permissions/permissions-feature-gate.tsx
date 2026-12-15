import { useCameraPermissions } from 'expo-camera'
import * as Location from 'expo-location'
import * as Notifications from 'expo-notifications'
import { router } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { ShellUiActionButton } from '@/features/shell/ui/shell-ui-action-button'
import { useMobileWalletAccount } from '@/features/wallet/data-access/use-mobile-wallet-account'
import { useWalletConnect } from '@/features/wallet/data-access/use-wallet-connect'

const GREEN = '#14F195'
const PURPLE = '#8E2DE5'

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
  const walletAddress = useMobileWalletAccount()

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

  // Returning users (permissions granted + wallet connected) skip this
  // screen entirely: after the purple splash they land straight on /home
  // instead of flashing the permission UI.
  const walletConnected = connectWallet == null || walletAddress != null
  useEffect(() => {
    if (isLoadingPermissions || !allGranted || !walletConnected) return
    router.replace('/home')
  }, [allGranted, isLoadingPermissions, walletConnected])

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
    return <View style={{ backgroundColor: PURPLE, flex: 1 }} />
  }

  // One button, three states: connect the wallet first, then grant
  // permissions, then enter SEEK. Always white.
  const needsWalletConnect = connectWallet != null && walletAddress == null
  function handleMainButton() {
    if (needsWalletConnect) {
      const pending = connectWallet?.()
      if (pending) void pending.catch(() => undefined)
    } else if (allGranted) {
      router.replace('/home')
    } else {
      void requestAll()
    }
  }
  const mainButtonLabel = needsWalletConnect ? 'Connect Wallet' : allGranted ? 'Enter SEEK' : 'Grant camera + location'

  return (
    <View
      className="flex-1 px-5"
      style={{ backgroundColor: PURPLE, paddingBottom: insets.bottom + 24, paddingTop: insets.top + 24 }}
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

      <View style={{ alignItems: 'center' }}>
        <View style={{ maxWidth: 420, width: '100%' }}>
          <ShellUiActionButton backgroundColor="#FFFFFF" onPress={handleMainButton} textColor="#000000">
            {mainButtonLabel}
          </ShellUiActionButton>
        </View>
      </View>
    </View>
  )
}
