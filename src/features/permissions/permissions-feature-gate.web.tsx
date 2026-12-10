import { router } from 'expo-router'
import { useEffect } from 'react'
import { ActivityIndicator, View } from 'react-native'

export function PermissionsFeatureGate() {
  useEffect(() => {
    const timeout = setTimeout(() => router.replace('/home'), 150)
    return () => clearTimeout(timeout)
  }, [])

  return (
    <View style={{ alignItems: 'center', backgroundColor: '#050505', flex: 1, justifyContent: 'center' }}>
      <ActivityIndicator color="#14F195" />
    </View>
  )
}
