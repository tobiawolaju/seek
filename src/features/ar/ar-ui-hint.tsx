import { useEffect, useRef, useState } from 'react'
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { m3Shape } from '@/features/shell/data-access/material3'

const HOLD_MS = 3000

/** Hold feedback: bar background transitions dark -> purple over the hold. */
function mixHoldColor(p: number): string {
  const r = Math.round(10 + (142 - 10) * p)
  const g = Math.round(12 + (45 - 12) * p)
  const b = Math.round(14 + (229 - 14) * p)
  return `rgb(${r}, ${g}, ${b})`
}

/**
 * Status hint bar — also the hold-to-add control: press-and-hold for 3s
 * (background transitions from dark to purple) while the camera screens
 * swap the text to "Point the camera…", then onHoldComplete fires.
 * A tap does nothing.
 */
export function ArUiHint({
  compact = false,
  docked = false,
  onHoldComplete,
  onHoldingChange,
  text,
}: {
  compact?: boolean
  /** Docked into the (hidden) tab-bar slot while a marker cube is showing. */
  docked?: boolean
  onHoldComplete?: () => void
  onHoldingChange?: (holding: boolean) => void
  text: string
}) {
  const insets = useSafeAreaInsets()
  const [progress, setProgress] = useState(0)

  // Animated dock: bottom slot above the tab bar normally; slides down into
  // the tab-bar position while docked, and back up when undocked.
  const [bottomAnim] = useState(() => new Animated.Value(docked ? insets.bottom + 12 : insets.bottom + 82))
  useEffect(() => {
    Animated.timing(bottomAnim, {
      duration: 250,
      toValue: docked ? insets.bottom + 12 : insets.bottom + 82,
      useNativeDriver: false,
    }).start()
  }, [bottomAnim, docked, insets.bottom])

  const startRef = useRef<number | null>(null)
  const rafRef = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    },
    [],
  )

  function cancelHold() {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    startRef.current = null
    setProgress(0)
    onHoldingChange?.(false)
  }

  function startHold() {
    if (!onHoldComplete) return
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    startRef.current = Date.now()
    onHoldingChange?.(true)
    const tick = () => {
      const start = startRef.current
      if (start === null) return
      const p = Math.min((Date.now() - start) / HOLD_MS, 1)
      setProgress(p)
      if (p >= 1) {
        rafRef.current = null
        startRef.current = null
        setProgress(0)
        onHoldingChange?.(false)
        onHoldComplete()
        return
      }
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
  }

  // Styled and positioned like the wallet connect button: centered bar
  // anchored above the bottom tab bar, capped at the same maximum width as
  // the filter container (420).
  return (
    <Animated.View
      pointerEvents="box-none"
      style={{
        alignItems: 'center',
        bottom: bottomAnim,
        left: 0,
        paddingHorizontal: 12,
        position: 'absolute',
        right: 0,
      }}
    >
      <View style={{ maxWidth: 420, width: '100%' }}>
        <Pressable
          accessibilityLabel={text}
          onPressIn={startHold}
          onPressOut={cancelHold}
          style={{
            alignItems: 'center',
            backgroundColor: mixHoldColor(progress),
            borderRadius: m3Shape.cornerExtraLarge,
            justifyContent: 'center',
            minHeight: 58,
            paddingHorizontal: 20,
            paddingVertical: 18,
            width: '100%',
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: compact ? 12 : 16, fontWeight: '600', textAlign: 'center' }}>
            {text}
          </Text>
        </Pressable>
      </View>
    </Animated.View>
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
