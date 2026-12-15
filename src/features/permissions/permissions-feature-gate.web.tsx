import { router } from 'expo-router'
import { useEffect } from 'react'
import { ActivityIndicator, View } from 'react-native'

export function PermissionsFeatureGate() {
  useEffect(() => {
    const timeout = setTimeout(() => router.replace('/home'), 150)
    return () => clearTimeout(timeout)
  }, [])

  return (
    <View style={{ alignItems: 'center', backgroundColor: '#8E2DE5', flex: 1, justifyContent: 'center' }}>
      <ActivityIndicator color="#FFFFFF" size="large" />
    </View>
  )
}
