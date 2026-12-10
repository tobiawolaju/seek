import { useId } from 'react'
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

const PURPLE = '#9945FF'

export function HomeUiHeader({
  floating = false,
  subtitle,
  subtitleOpacity = 0.5,
  textColor = '#FFFFFF',
  title,
}: {
  floating?: boolean
  subtitle?: string
  subtitleOpacity?: number
  textColor?: string
  title: string
}) {
  const { height } = useWindowDimensions()
  const gradientId = `header-gradient-${useId().replace(/[:]/g, '')}`

  return (
    <View
      pointerEvents="none"
      style={[
        {
          alignItems: 'center',
          height: height * 0.1,
          justifyContent: 'center',
          overflow: 'hidden',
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
      <Text style={{ color: textColor, fontFamily: 'BitcountGridDouble', fontSize: 22, letterSpacing: 0.5 }}>{title}</Text>
      {subtitle ? (
        <Text style={{ color: textColor, fontSize: 12, fontWeight: '500', marginTop: 2, opacity: subtitleOpacity }}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  )
}
