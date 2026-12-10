import { useState, type ReactNode } from 'react'
import { Animated, Platform, Pressable, type StyleProp, type ViewStyle } from 'react-native'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

export function PressableScale({
  children,
  onPress,
  style,
}: {
  children: ReactNode
  onPress?: () => void
  style?: StyleProp<ViewStyle>
}) {
  const [scale] = useState(() => new Animated.Value(1))

  function handlePress() {
    scale.stopAnimation()
    const useNativeDriver = Platform.OS !== 'web'
    Animated.sequence([
      Animated.timing(scale, { duration: 70, toValue: 0.7, useNativeDriver }),
      Animated.timing(scale, { duration: 180, toValue: 1, useNativeDriver }),
    ]).start(({ finished }) => {
      if (finished) {
        onPress?.()
      }
    })
  }

  return (
    <AnimatedPressable onPress={handlePress} style={[style, { transform: [{ scale }] }]}>
      {children}
    </AnimatedPressable>
  )
}
