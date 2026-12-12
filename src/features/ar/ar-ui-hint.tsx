import { StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { m3, m3Shape } from '@/features/shell/data-access/material3'

export function ArUiHint({ text }: { text: string }) {
  const insets = useSafeAreaInsets()

  // Styled and positioned like the wallet connect button: full-width dark
  // surface bar anchored above the bottom tab bar.
  return (
    <View
      pointerEvents="none"
      style={{
        bottom: insets.bottom + 82,
        left: 12,
        position: 'absolute',
        right: 12,
      }}
    >
      <View
        style={{
          alignItems: 'center',
          backgroundColor: m3.surfaceContainer,
          borderRadius: m3Shape.cornerExtraLarge,
          justifyContent: 'center',
          minHeight: 58,
          paddingHorizontal: 20,
          paddingVertical: 18,
        }}
      >
        <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '600', textAlign: 'center' }}>{text}</Text>
      </View>
    </View>
  )
}

export function ArUiScanFrame() {
  return (
    <View className="absolute inset-0 items-center justify-center" pointerEvents="none">
      <View style={styles.frame}>
        <View style={[styles.corner, styles.topLeft]} />
        <View style={[styles.corner, styles.topRight]} />
        <View style={[styles.corner, styles.bottomLeft]} />
        <View style={[styles.corner, styles.bottomRight]} />
      </View>
    </View>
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
    borderColor: '#14F195',
    height: CORNER_SIZE,
    position: 'absolute',
    width: CORNER_SIZE,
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
