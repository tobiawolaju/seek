import * as Notifications from 'expo-notifications'
import { AndroidImportance } from 'expo-notifications'
import { useEffect } from 'react'
import { Platform } from 'react-native'
import { createMMKV } from 'react-native-mmkv'

import { DISCOVERABLE_ITEMS } from '@/features/discovery/data/discoverable-items'

const CHANNEL_ID = 'welcome'
const PURPLE = '#9945FF'
const SENT_KEY = 'welcome-sent'
const storage = createMMKV({ id: 'seek-notifications' })

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
})

export function useWelcomeNotification() {
  useEffect(() => {
    if (storage.getBoolean(SENT_KEY)) return

    async function scheduleWelcome() {
      const current = await Notifications.getPermissionsAsync()
      const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted
      if (!granted) return

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
          importance: AndroidImportance.HIGH,
          lightColor: PURPLE,
          name: 'Welcome',
        })
      }

      await Notifications.scheduleNotificationAsync({
        content: {
          body: `${DISCOVERABLE_ITEMS.length} items nearby`,
          color: PURPLE,
          title: 'SEEK',
        },
        trigger: null,
      })

      storage.set(SENT_KEY, true)
    }

    void scheduleWelcome()
  }, [])
}
