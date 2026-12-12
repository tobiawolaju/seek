import { useId, useState } from 'react'
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

const PURPLE = '#9945FF'

const SHAPE_COLORS = ['#9945FF', '#14F195', '#F97316', '#EC4899', '#3B82F6', '#FACC15', '#22D3EE', '#F87171']

const SHAPE_SIZE = 26
const SHAPE_COUNT = 8

const GRADIENT_DIRECTIONS: [number, number, number, number][] = [
  [0, 0, 1, 1],
  [1, 0, 0, 1],
  [0, 1, 1, 0],
  [1, 1, 0, 0],
]

function randomShapeColors(): [string, string] {
  const firstIndex = Math.floor(Math.random() * SHAPE_COLORS.length)
  let secondIndex = Math.floor(Math.random() * (SHAPE_COLORS.length - 1))
  if (secondIndex >= firstIndex) {
    secondIndex += 1
  }
  return [SHAPE_COLORS[firstIndex], SHAPE_COLORS[secondIndex]]
}

export function HomeUiHeader({
  floating = false,
  showShapes = true,
  textColor = '#FFFFFF',
  title,
}: {
  floating?: boolean
  showShapes?: boolean
  textColor?: string
  title: string
}) {
  const { height, width } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const gradientId = `header-gradient-${useId().replace(/[:]/g, '')}`
  // Generated once per mount: static gradient shapes, no network images and
  // no per-frame work, so they cost nothing at runtime.
  const [shapes] = useState(() =>
    Array.from({ length: SHAPE_COUNT }, () => {
      const [colorA, colorB] = randomShapeColors()
      const [x1, y1, x2, y2] = GRADIENT_DIRECTIONS[Math.floor(Math.random() * GRADIENT_DIRECTIONS.length)]
      return { colorA, colorB, left: Math.random(), top: Math.random(), x1, x2, y1, y2 }
    }),
  )
  // Keep the title clear of the status bar / punch-hole camera notch.
  const topInset = Math.max(insets.top, 28)
  const headerHeight = Math.max(height * 0.17, topInset + 104)
  const scatterWidth = Math.max(0, width - SHAPE_SIZE)
  const scatterHeight = Math.max(0, headerHeight - SHAPE_SIZE)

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
      {showShapes
        ? shapes.map((shape, index) => {
            const shapeGradientId = `${gradientId}-shape-${index}`
            return (
              <Svg
                height={SHAPE_SIZE}
                key={shapeGradientId}
                style={{
                  left: shape.left * scatterWidth,
                  position: 'absolute',
                  top: shape.top * scatterHeight,
                }}
                width={SHAPE_SIZE}
              >
                <Defs>
                  <LinearGradient id={shapeGradientId} x1={shape.x1} y1={shape.y1} x2={shape.x2} y2={shape.y2}>
                    <Stop offset="0" stopColor={shape.colorA} />
                    <Stop offset="1" stopColor={shape.colorB} />
                  </LinearGradient>
                </Defs>
                <Rect fill={`url(#${shapeGradientId})`} height={SHAPE_SIZE} rx={7} width={SHAPE_SIZE} />
              </Svg>
            )
          })
        : null}
      <Text style={{ color: textColor, fontSize: 30, fontWeight: '700', letterSpacing: 0.5 }}>{title}</Text>
    </View>
  )
}
