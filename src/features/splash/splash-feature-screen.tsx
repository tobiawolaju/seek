import * as SplashScreen from 'expo-splash-screen'
import { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'

SplashScreen.preventAutoHideAsync().catch(() => undefined)

export function SplashFeatureScreen({ onFinish }: { onFinish: () => void }) {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => undefined)
    const timeout = setTimeout(onFinish, 1400)
    return () => clearTimeout(timeout)
  }, [onFinish])

  return (
    <View style={styles.root}>
      <Text style={styles.wordmark}>SEEK</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    backgroundColor: '#050505',
    flex: 1,
    justifyContent: 'center',
  },
  wordmark: {
    color: '#9945FF',
    fontFamily: 'BitcountGridDouble',
    fontSize: 68,
    letterSpacing: 12,
  },
})
