import { useId } from 'react'
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

const PURPLE = '#9945FF'

export function HomeUiHeader({
  floating = false,
  textColor = '#FFFFFF',
  title,
}: {
  floating?: boolean
  textColor?: string
  title: string
}) {
  const { height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const gradientId = `header-gradient-${useId().replace(/[:]/g, '')}`
  // Keep the title clear of the status bar / punch-hole camera notch.
  const topInset = Math.max(insets.top, 28)
  const headerHeight = Math.max(height * 0.17, topInset + 104)

  return (
    <View
      pointerEvents="none"
      style={[
        {
          alignItems: 'center',
          height: headerHeight,
          justifyContent: 'center',
          overflow: 'hidden',
          paddingTop: topInset,
        },
        floating && { left: 0, position: 'absolute', right: 0, top: 0, zIndex: 2 },
      ]}
    >
      <Svg height="100%" style={StyleSheet.absoluteFill} width="100%">
        <Defs>
          <LinearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <Stop offset="0" stopColor={PURPLE} stopOpacity="0.9" />
            <Stop offset="0.6" stopColor={PURPLE} stopOpacity="0.3" />
            <Stop offset="1" stopColor={PURPLE} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect fill={`url(#${gradientId})`} height="100%" width="100%" />
      </Svg>
      <Text style={{ color: textColor, fontSize: 30, fontWeight: '700', letterSpacing: 0.5 }}>{title}</Text>
    </View>
  )
}
