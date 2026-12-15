import { useEffect, useState } from 'react'
import { Animated, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { CoinGeckoAttribution } from '@/features/coingecko/ui/coingecko-attribution'
import { m3Shape } from '@/features/shell/data-access/material3'

export function ArUiHint({ text }: { text: string }) {
  const insets = useSafeAreaInsets()

  // Styled and positioned like the wallet connect button: centered bar
  // anchored above the bottom tab bar, capped at the same maximum width as
  // the filter container (560).
  return (
    <View
      pointerEvents="none"
      style={{
        alignItems: 'center',
        bottom: insets.bottom + 82,
        left: 0,
        paddingHorizontal: 12,
        position: 'absolute',
        right: 0,
      }}
    >
      <View
        style={{
          alignItems: 'center',
          backgroundColor: '#FFFFFF',
          borderRadius: m3Shape.cornerExtraLarge,
          justifyContent: 'center',
          maxWidth: 560,
          minHeight: 58,
          paddingHorizontal: 20,
          paddingVertical: 18,
          width: '100%',
        }}
      >
        <Text style={{ color: '#000000', fontSize: 16, fontWeight: '600', textAlign: 'center' }}>{text}</Text>
      </View>
      {/* Token/drop values in the AR overlay + scan-result sheet are CoinGecko-sourced. */}
      <View style={{ marginTop: 8 }}>
        <CoinGeckoAttribution size="sm" />
      </View>
    </View>
  )
}

const SCAN_FRAME_OPACITY = 0.5

export function ArUiScanFrame({ visible = true }: { visible?: boolean }) {
  const [opacity] = useState(() => new Animated.Value(visible ? SCAN_FRAME_OPACITY : 0))

  useEffect(() => {
    Animated.timing(opacity, {
      duration: 250,
      toValue: visible ? SCAN_FRAME_OPACITY : 0,
      useNativeDriver: true,
    }).start()
  }, [opacity, visible])

  return (
    <Animated.View pointerEvents="none" style={[styles.scanFrame, { opacity }]}>
      <View style={styles.frame}>
        <View style={[styles.corner, styles.topLeft]} />
        <View style={[styles.corner, styles.topRight]} />
        <View style={[styles.corner, styles.bottomLeft]} />
        <View style={[styles.corner, styles.bottomRight]} />
      </View>
    </Animated.View>
  )
}

const CORNER_SIZE = 42

const styles = StyleSheet.create({
  bottomLeft: {
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 20,
    bottom: 0,
    left: 0,
  },
  bottomRight: {
    borderBottomWidth: 3,
    borderBottomRightRadius: 20,
    borderRightWidth: 3,
    bottom: 0,
    right: 0,
  },
  corner: {
    borderColor: '#FFFFFF',
    height: CORNER_SIZE,
    position: 'absolute',
    width: CORNER_SIZE,
  },
  scanFrame: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  frame: {
    height: 220,
    width: 220,
  },
  topLeft: {
    borderLeftWidth: 3,
    borderTopLeftRadius: 20,
    borderTopWidth: 3,
    left: 0,
    top: 0,
  },
  topRight: {
    borderRightWidth: 3,
    borderTopRightRadius: 20,
    borderTopWidth: 3,
    right: 0,
    top: 0,
  },
})
