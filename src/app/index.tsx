import { router } from 'expo-router'
import { useEffect } from 'react'
import { View } from 'react-native'

/**
 * Entry route: no in-app splash screen — the native splash (dragon logo on
 * purple) shows until the app is ready, then this route forwards straight
 * to /permissions on the same purple background (seamless, no flash).
 */
export default function Index() {
  useEffect(() => {
    router.replace('/permissions')
  }, [])

  return <View style={{ backgroundColor: '#8E2DE5', flex: 1 }} />
}
