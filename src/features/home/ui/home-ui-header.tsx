import { useId, useState } from 'react'
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

const PURPLE = '#9945FF'

const LOGOS = [
  'https://coin-images.coingecko.com/coins/images/4128/large/solana.png?1718769756',
  'https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg?1696527587',
  'https://coin-images.coingecko.com/coins/images/33760/large/image.jpg?1702964227',
  'https://coin-images.coingecko.com/coins/images/34188/large/jup.png?1704266489',
]

const IMAGE_SIZE = 15

export function HomeUiHeader({
  floating = false,
  showImages = true,
  subtitle,
  subtitleOpacity = 0.5,
  textColor = '#FFFFFF',
  title,
}: {
  floating?: boolean
  showImages?: boolean
  subtitle?: string
  subtitleOpacity?: number
  textColor?: string
  title: string
}) {
  const { height, width } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const gradientId = `header-gradient-${useId().replace(/[:]/g, '')}`
  const [scatter] = useState(() =>
    Array.from({ length: 8 }, (_, index) => ({
      left: Math.random(),
      logo: LOGOS[index % LOGOS.length],
      top: Math.random(),
    })),
  )
  // Keep the title clear of the status bar / punch-hole camera notch.
  const topInset = Math.max(insets.top, 28)
  const headerHeight = Math.max(height * 0.13, topInset + 76)
  const scatterWidth = Math.max(0, width - IMAGE_SIZE)
  const scatterHeight = Math.max(0, headerHeight - IMAGE_SIZE)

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
      {showImages
        ? scatter.map((item, index) => (
            <Image
              key={`${item.logo}-${index}`}
              source={{ uri: item.logo }}
              style={{
                borderRadius: 0,
                height: IMAGE_SIZE,
                left: item.left * scatterWidth,
                position: 'absolute',
                top: item.top * scatterHeight,
                width: IMAGE_SIZE,
              }}
            />
          ))
        : null}
      <Text style={{ color: textColor, fontSize: 22, fontWeight: '700', letterSpacing: 0.5 }}>{title}</Text>
      {subtitle ? (
        <Text style={{ color: textColor, fontSize: 12, fontWeight: '500', marginTop: 2, opacity: subtitleOpacity }}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  )
}
