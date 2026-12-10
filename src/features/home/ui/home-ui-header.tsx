import { useId } from 'react'
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

const PURPLE = '#9945FF'

const LOGOS = [
  'https://coin-images.coingecko.com/coins/images/4128/large/solana.png?1718769756',
  'https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg?1696527587',
  'https://coin-images.coingecko.com/coins/images/33760/large/image.jpg?1702964227',
  'https://coin-images.coingecko.com/coins/images/34188/large/jup.png?1704266489',
]

const SCATTER = Array.from({ length: 8 }, (_, index) => ({
  left: Math.random(),
  logo: LOGOS[index % LOGOS.length],
  opacity: 0.3 + Math.random() * 0.55,
  top: Math.random(),
}))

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
  const { height, width } = useWindowDimensions()
  const gradientId = `header-gradient-${useId().replace(/[:]/g, '')}`
  const headerHeight = height * 0.1
  const scatterWidth = Math.max(0, width - 25)
  const scatterHeight = Math.max(0, headerHeight - 25)

  return (
    <View
      pointerEvents="none"
      style={[
        {
          alignItems: 'center',
          height: headerHeight,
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
      {SCATTER.map((item, index) => (
        <Image
          key={`${item.logo}-${index}`}
          source={{ uri: item.logo }}
          style={{
            borderRadius: 12.5,
            height: 25,
            left: item.left * scatterWidth,
            opacity: item.opacity,
            position: 'absolute',
            top: item.top * scatterHeight,
            width: 25,
          }}
        />
      ))}
      <Text style={{ color: textColor, fontFamily: 'BitcountGridDouble', fontSize: 22, letterSpacing: 0.5 }}>{title}</Text>
      {subtitle ? (
        <Text style={{ color: textColor, fontSize: 12, fontWeight: '500', marginTop: 2, opacity: subtitleOpacity }}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  )
}
