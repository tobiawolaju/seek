import * as SplashScreen from 'expo-splash-screen'
import { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

SplashScreen.preventAutoHideAsync().catch(() => undefined)

const GREEN = '#14F195'
const PURPLE = '#9945FF'

export function SplashFeatureScreen({ onFinish }: { onFinish: () => void }) {
  const insets = useSafeAreaInsets()

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => undefined)
    const timeout = setTimeout(onFinish, 2200)
    return () => clearTimeout(timeout)
  }, [onFinish])

  return (
    <View style={styles.root}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id="splashBg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#0B0417" />
            <Stop offset="0.5" stopColor="#050505" />
            <Stop offset="1" stopColor="#02120B" />
          </LinearGradient>
          <LinearGradient id="wordmark" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={GREEN} />
            <Stop offset="1" stopColor={PURPLE} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#splashBg)" />
      </Svg>

      <View style={[styles.glow, styles.glowGreen]} />
      <View style={[styles.glow, styles.glowPurple]} />

      <View style={[styles.content, { paddingTop: insets.top, paddingBottom: insets.bottom + 32 }]}>
        <Animated.View entering={FadeIn.duration(700)} style={styles.logoBlock}>
          <Text style={styles.wordmark}>SEEK</Text>
          <Svg width={148} height={5} style={styles.underline}>
            <Defs>
              <LinearGradient id="rule" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={GREEN} />
                <Stop offset="1" stopColor={PURPLE} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width={148} height={5} rx={2.5} fill="url(#rule)" />
          </Svg>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(300).duration(700)} style={styles.taglineBlock}>
          <Text style={styles.tagline}>Something new on Solana.</Text>
          <Text style={[styles.tagline, styles.taglineAccent]}>Go find it.</Text>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(600).duration(700)} style={styles.footer}>
          <View style={styles.dot} />
          <Text style={styles.footerText}>Powered by Solana</Text>
        </Animated.View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  content: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  dot: {
    backgroundColor: GREEN,
    borderRadius: 3,
    height: 6,
    width: 6,
  },
  footer: {
    alignItems: 'center',
    bottom: 40,
    flexDirection: 'row',
    gap: 8,
    position: 'absolute',
  },
  footerText: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 13,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  glow: {
    borderRadius: 260,
    height: 360,
    opacity: 0.28,
    position: 'absolute',
    width: 360,
  },
  glowGreen: {
    backgroundColor: GREEN,
    bottom: -120,
    left: -140,
  },
  glowPurple: {
    backgroundColor: PURPLE,
    right: -140,
    top: -120,
  },
  logoBlock: {
    alignItems: 'center',
    gap: 14,
  },
  root: {
    backgroundColor: '#050505',
    flex: 1,
  },
  tagline: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 18,
    fontWeight: '500',
    textAlign: 'center',
  },
  taglineAccent: {
    color: GREEN,
    fontWeight: '700',
  },
  taglineBlock: {
    gap: 6,
    marginTop: 22,
  },
  underline: {
    borderRadius: 3,
  },
  wordmark: {
    color: '#FFFFFF',
    fontSize: 68,
    fontWeight: '800',
    letterSpacing: 12,
    textShadowColor: 'rgba(153,69,255,0.45)',
    textShadowOffset: { height: 0, width: 0 },
    textShadowRadius: 24,
  },
})
