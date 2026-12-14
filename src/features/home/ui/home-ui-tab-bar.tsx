import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import type { ComponentProps } from 'react'
import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, Platform, Pressable, View } from 'react-native'
import type { ViewStyle } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'

import { m3Shape } from '@/features/shell/data-access/material3'

export type HomeTab = {
  activeIcon: ComponentProps<typeof MaterialIcons>['name']
  icon: ComponentProps<typeof MaterialIcons>['name']
  key: string
  label: string
}

const INDICATOR_WIDTH = 60
const INDICATOR_HEIGHT = 40
const ROW_HEIGHT = 44

/**
 * Material "kid_star" glyph (star with a face), drawn inline — it is not
 * part of the bundled MaterialIcons font. Face features use the tab bar's
 * dark background color so they read as cut-outs.
 */
function KidStarIcon({ color, opacity }: { color: string; opacity: number }) {
  return (
    <Svg height={24} style={{ opacity }} viewBox="0 0 24 24" width={24}>
      <Path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" fill={color} />
      <Circle cx={9.2} cy={10.6} fill="#0D1014" r={1.25} />
      <Circle cx={14.8} cy={10.6} fill="#0D1014" r={1.25} />
      <Path
        d="M9.4 13.6c.8.9 1.7 1.4 2.6 1.4s1.8-.5 2.6-1.4"
        fill="none"
        stroke="#0D1014"
        strokeLinecap="round"
        strokeWidth={1.3}
      />
    </Svg>
  )
}

type TabLayout = { width: number; x: number }

const glassWebStyle =
  Platform.OS === 'web'
    ? ({
        WebkitBackdropFilter: 'blur(18px) saturate(180%)',
        backdropFilter: 'blur(18px) saturate(180%)',
      } as unknown as ViewStyle)
    : undefined

export function HomeUiTabBar({
  activeIndex,
  bottomInset,
  hidden = false,
  onSelect,
  tabs,
}: {
  activeIndex: number
  bottomInset: number
  /** Fades the bar out (e.g. while the map sheet is open) without unmounting it. */
  hidden?: boolean
  onSelect: (index: number) => void
  tabs: HomeTab[]
}) {
  const [layouts, setLayouts] = useState<TabLayout[]>([])
  const [translateX] = useState(() => new Animated.Value(0))
  const [opacity] = useState(() => new Animated.Value(1))

  useEffect(() => {
    Animated.timing(opacity, {
      duration: 180,
      toValue: hidden ? 0 : 1,
      useNativeDriver: Platform.OS !== 'web',
    }).start()
  }, [hidden, opacity])
  const hasPositioned = useRef(false)
  const ready = layouts.filter(Boolean).length === tabs.length
  const layout = layouts[activeIndex]
  const targetX = layout ? layout.x + (layout.width - INDICATOR_WIDTH) / 2 : 0

  useEffect(() => {
    if (!ready) return
    if (!hasPositioned.current) {
      hasPositioned.current = true
      translateX.setValue(targetX)
      return
    }
    const animation = Animated.timing(translateX, {
      delay: 40,
      duration: 300,
      easing: Easing.out(Easing.cubic),
      toValue: targetX,
      useNativeDriver: Platform.OS !== 'web',
    })
    animation.start()
    return () => animation.stop()
  }, [ready, targetX, translateX])

  return (
    <Animated.View
      pointerEvents={hidden ? 'none' : 'auto'}
      style={{
        bottom: Math.max(bottomInset, 10) + 10,
        left: 0,
        opacity,
        paddingHorizontal: 16,
        position: 'absolute',
        right: 0,
      }}
    >
      <View
        style={{
          alignSelf: 'center',
          backgroundColor: 'rgba(13,16,20,0.92)',
          borderRadius: m3Shape.cornerExtraLarge,
          elevation: 6,
          maxWidth: 420,
          padding: 6,
          shadowColor: '#000000',
          shadowOffset: { height: 6, width: 0 },
          shadowOpacity: 0.4,
          shadowRadius: 12,
          width: '100%',
        }}
      >
        <View style={{ flexDirection: 'row', height: ROW_HEIGHT }}>
          {ready ? (
            <Animated.View
              style={[
                {
                  backgroundColor: 'rgba(255,255,255,0.14)',
                  borderColor: 'rgba(255,255,255,0.35)',
                  borderRadius: INDICATOR_HEIGHT / 2,
                  borderWidth: 1,
                  height: INDICATOR_HEIGHT,
                  left: 0,
                  overflow: 'hidden',
                  position: 'absolute',
                  top: (ROW_HEIGHT - INDICATOR_HEIGHT) / 2,
                  transform: [{ translateX }],
                  width: INDICATOR_WIDTH,
                },
                glassWebStyle,
              ]}
            >
              <View
                style={{
                  backgroundColor: 'rgba(255,255,255,0.10)',
                  height: '50%',
                  left: 0,
                  position: 'absolute',
                  right: 0,
                  top: 0,
                }}
              />
              <View
                style={{
                  backgroundColor: 'rgba(255,255,255,0.65)',
                  height: 1,
                  left: 10,
                  position: 'absolute',
                  right: 10,
                  top: 0,
                }}
              />
              <View
                style={{
                  backgroundColor: 'rgba(255,255,255,0.12)',
                  bottom: 0,
                  height: 1,
                  left: 14,
                  position: 'absolute',
                  right: 14,
                }}
              />
            </Animated.View>
          ) : null}
          {tabs.map((tab, index) => {
            const active = index === activeIndex
            return (
              <Pressable
                key={tab.key}
                accessibilityLabel={tab.label}
                accessibilityRole="tab"
                accessibilityState={{ selected: index === activeIndex }}
                onLayout={(event) => {
                  const { width, x } = event.nativeEvent.layout
                  setLayouts((previous) => {
                    const next = [...previous]
                    next[index] = { width, x }
                    return next
                  })
                }}
                onPress={() => onSelect(index)}
                style={{ alignItems: 'center', flex: 1, justifyContent: 'center' }}
              >
                {tab.key === 'saved' ? (
                  <KidStarIcon color="#FFFFFF" opacity={active ? 1 : 0.65} />
                ) : (
                  <MaterialIcons
                    color="#FFFFFF"
                    name={active ? tab.activeIcon : tab.icon}
                    size={24}
                    style={{ opacity: active ? 1 : 0.65 }}
                  />
                )}
              </Pressable>
            )
          })}
        </View>
      </View>
    </Animated.View>
  )
}
