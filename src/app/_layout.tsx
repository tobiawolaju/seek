import '../global.css'

import { useFonts } from 'expo-font'
import { Stack } from 'expo-router/stack'
import { View } from 'react-native'

import { AppProviders } from '@/features/core/data-access/app-providers'

export default function Layout() {
  const [fontsLoaded, fontError] = useFonts({
    BitcountGridDouble: require('../../assets/fonts/BitcountGridDouble.ttf'),
  })

  if (!fontsLoaded && !fontError) {
    return <View style={{ backgroundColor: '#050505', flex: 1 }} />
  }

  return (
    <AppProviders>
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: '#050505' },
          headerShown: false,
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="permissions" />
        <Stack.Screen name="home" />
      </Stack>
    </AppProviders>
  )
}
