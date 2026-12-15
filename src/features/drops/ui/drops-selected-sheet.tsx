import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useEffect, useId, useRef, useState } from 'react'
import {
  Animated,
  Dimensions,
  Image,
  Keyboard,
  Platform,
  Pressable,
  Text,
  useWindowDimensions,
  View,
  type GestureResponderEvent,
} from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { CoinGeckoAttribution } from '@/features/coingecko/ui/coingecko-attribution'
import { DISCOVERY_CATEGORIES, type DiscoverableItem } from '@/features/discovery/data/discoverable-items'
import { toggleSaved } from '@/features/discovery/data/discoverable-store'
import { DISCOVERY_CATEGORY_ICONS, DiscoverableItemDetail } from '@/features/discovery/ui/discoverable-item-detail'

type Snap = 'closed' | 'peek' | 'full'

const peekHeight = () => Dimensions.get('window').height * 0.5
const fullHeight = () => Dimensions.get('window').height

/**
 * Selected-item bottom sheet for the map. Two snap points — half screen
 * (50vh, partially open) and full screen (100vh) — with drag/flick gestures
 * on the header and tap-to-toggle. Solid dark background at every snap;
 * while open, the parent hides the tab bar and category filters.
 * Colors/padding are explicit styles matching the Bookmarks page rhythm
 * (20px horizontal padding, 16px card padding).
 */
export function DropsSelectedSheet({
  item,
  onClose,
  onPayNowVenue,
  onScanGeodrop,
  onSnapChange,
  onVisibilityChange,
}: {
  item: DiscoverableItem | null
  onClose: () => void
  /** Spend-spot "Pay Now" hands off to the Wallet Send sheet. */
  onPayNowVenue?: (input: {
    mintAddress?: string | null
    recipientWallet: string
    tokenTicker: string
    venueTitle?: string
  }) => void
  /** QR GeoDrops hand off to the scanner tab with their id as context. */
  onScanGeodrop?: (id: string) => void
  /** Fires with the settled snap state ('peek' | 'full' | null when closed). */
  onSnapChange?: (snap: 'peek' | 'full' | null) => void
  onVisibilityChange?: (open: boolean) => void
}) {
  const insets = useSafeAreaInsets()
  const [heightAnim] = useState(() => new Animated.Value(0))
  const [mountedItem, setMountedItem] = useState<DiscoverableItem | null>(null)
  const [prevItem, setPrevItem] = useState<DiscoverableItem | null>(null)
  const [keyboardHeight, setKeyboardHeight] = useState(0)
  const [snapState, setSnapState] = useState<Snap>('closed')
  const { height: windowHeight } = useWindowDimensions()

  const snapRef = useRef<Snap>('closed')
  const currentHeightRef = useRef(0)
  const startYRef = useRef(0)
  const startHeightRef = useRef(0)
  const startTimeRef = useRef(0)
  const startInHeaderRef = useRef(false)
  const onCloseRef = useRef(onClose)
  const onVisibilityRef = useRef(onVisibilityChange)
  const onSnapRef = useRef(onSnapChange)
  const fadeId = `sheet-fade-${useId().replace(/[:]/g, '')}`

  useEffect(() => {
    onCloseRef.current = onClose
    onVisibilityRef.current = onVisibilityChange
    onSnapRef.current = onSnapChange
  }, [onClose, onSnapChange, onVisibilityChange])

  // Keep the last item mounted while the sheet animates closed; sync by
  // object identity so store updates (replies, votes, claims) refresh live.
  if (item !== prevItem) {
    setPrevItem(item)
    if (item) setMountedItem(item)
  }

  const animateTo = (target: number) => {
    Animated.timing(heightAnim, { duration: 260, toValue: target, useNativeDriver: false }).start(() => {
      // Re-resolve 'full' against the CURRENT window height: with the Android
      // keyboard up (adjustResize) the window is shorter than when the
      // expand animation started, and the composer must sit above it.
      const resolved = target > 0 && target >= fullHeight() - 1 ? fullHeight() : target
      heightAnim.setValue(resolved)
      currentHeightRef.current = resolved
      if (resolved <= 0) {
        snapRef.current = 'closed'
        setSnapState('closed')
        setMountedItem(null)
        onSnapRef.current?.(null)
      } else {
        const snap: Snap = target >= fullHeight() - 1 ? 'full' : 'peek'
        snapRef.current = snap
        setSnapState(snap)
        onSnapRef.current?.(snap)
      }
    })
  }

  // Track the software keyboard so the note composer (text input + send
  // button, pinned at the sheet bottom) stays visible while typing.
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (event) => setKeyboardHeight(event.endCoordinates.height))
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])

  // While fully expanded, keep the sheet height matched to the visible
  // window: Android adjustResize shrinks it when the keyboard opens (and
  // restores it on hide), and rotation changes it too.
  useEffect(() => {
    if (snapRef.current === 'full') {
      currentHeightRef.current = windowHeight
      heightAnim.setValue(windowHeight)
    }
  }, [heightAnim, keyboardHeight, windowHeight])

  useEffect(() => {
    onVisibilityRef.current?.(item !== null)
  }, [item])

  useEffect(() => {
    if (item) {
      if (snapRef.current === 'closed') animateTo(peekHeight())
    } else if (snapRef.current !== 'closed') {
      animateTo(0)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item])

  const touchY = (event: GestureResponderEvent) => event.nativeEvent.pageY ?? event.nativeEvent.locationY
  const touchTime = (event: GestureResponderEvent) =>
    Number.isFinite(event.nativeEvent.timestamp) ? event.nativeEvent.timestamp : 0

  const handleTouchStart = (event: GestureResponderEvent) => {
    startYRef.current = touchY(event)
    startHeightRef.current = currentHeightRef.current
    startTimeRef.current = touchTime(event)
    // Tap-to-toggle only applies to touches starting in the header zone
    // (top ~132px of the sheet) so taps on inputs/buttons never collapse it.
    const sheetTop = Dimensions.get('window').height - currentHeightRef.current
    const y = touchY(event)
    startInHeaderRef.current = Number.isFinite(y) && y >= sheetTop && y <= sheetTop + 132
  }

  const handleTouchMove = (event: GestureResponderEvent) => {
    const pageY = touchY(event)
    if (!Number.isFinite(pageY) || !Number.isFinite(startYRef.current)) return
    const next = Math.min(Math.max(startHeightRef.current + (startYRef.current - pageY), 0), fullHeight())
    if (!Number.isFinite(next)) return
    currentHeightRef.current = next
    heightAnim.setValue(next)
  }

  const handleTouchEnd = (event: GestureResponderEvent) => {
    const endY = touchY(event)
    const dy = Number.isFinite(endY) && Number.isFinite(startYRef.current) ? endY - startYRef.current : 0
    const elapsed = touchTime(event) - startTimeRef.current
    const duration = Number.isFinite(elapsed) && elapsed > 0 ? elapsed : 0
    const height = currentHeightRef.current
    const isTap = Math.abs(dy) < 8 && (duration === 0 || duration < 300)
    if (isTap && startInHeaderRef.current) {
      animateTo(snapRef.current === 'full' ? peekHeight() : fullHeight())
      return
    }
    const velocity = duration > 0 ? dy / duration : 0
    if (velocity < -0.5) {
      animateTo(fullHeight())
    } else if (velocity > 0.5) {
      if (snapRef.current === 'full') animateTo(peekHeight())
      else onCloseRef.current()
    } else if (height < peekHeight() * 0.72) {
      onCloseRef.current()
    } else if (height < (peekHeight() + fullHeight()) / 2) {
      animateTo(peekHeight())
    } else {
      animateTo(fullHeight())
    }
  }

  if (!mountedItem) return null

  const tint = DISCOVERY_CATEGORIES[mountedItem.category].tint
  // Chat popups carry the Notes purple wash (rgba(147,51,234,0.16) composited on the sheet bg).
  const sheetBg = mountedItem.category === 'note' ? '#281B3D' : '#14171C'
  const peek = Math.max(peekHeight(), 1)
  const backdropOpacity = heightAnim.interpolate({
    extrapolate: 'clamp',
    inputRange: [0, peek],
    outputRange: [0, 0.45],
  })
  const fadeOpacity = heightAnim.interpolate({
    extrapolate: 'clamp',
    inputRange: [peek, peek + 140],
    outputRange: [1, 0],
  })
  const cornerRadius = heightAnim.interpolate({
    extrapolate: 'clamp',
    inputRange: [peek, fullHeight()],
    outputRange: [24, 0],
  })
  const isSeekPoints = mountedItem.category === 'seek-points'

  return (
    <View
      onTouchEnd={handleTouchEnd}
      onTouchMove={handleTouchMove}
      onTouchStart={handleTouchStart}
      pointerEvents="box-none"
      style={{ bottom: 0, left: 0, position: 'absolute', right: 0, top: 0, touchAction: 'none' }}
    >
      <Animated.View
        pointerEvents={item ? 'auto' : 'none'}
        style={{
          backgroundColor: '#000000',
          bottom: 0,
          left: 0,
          opacity: backdropOpacity,
          position: 'absolute',
          right: 0,
          top: 0,
        }}
      >
        <Pressable onPress={onClose} style={{ flex: 1 }} />
      </Animated.View>
      <Animated.View
        style={{
          backgroundColor: sheetBg,
          borderTopLeftRadius: cornerRadius,
          borderTopRightRadius: cornerRadius,
          bottom: 0,
          height: heightAnim,
          left: 0,
          overflow: 'hidden',
          // iOS/web keyboards overlay the window -> pad by their height.
          // Android adjustResize shrinks the window instead (handled by the
          // height-retarget effects above), so no extra padding there.
          paddingBottom: insets.bottom + 16 + (Platform.OS === 'android' ? 0 : keyboardHeight),
          position: 'absolute',
          right: 0,
          touchAction: 'none',
        }}
      >
        <View style={{ alignItems: 'flex-start', flexDirection: 'row', paddingHorizontal: 20 }}>
          <View style={{ flex: 1 }}>
            <View style={{ alignItems: 'center', paddingBottom: 4, paddingTop: 10 }}>
              <View style={{ backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 999, height: 4, width: 36 }} />
            </View>
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12, paddingBottom: 14, paddingTop: 8 }}>
              {/* Exact marker artwork: same image/icon, colors, and 15% corners as the tapped pin. */}
              {isSeekPoints ? (
                <View
                  style={{
                    alignItems: 'center',
                    backgroundColor: '#4BCC00',
                    borderRadius: 999,
                    height: 40,
                    justifyContent: 'center',
                    width: 40,
                  }}
                >
                  <MaterialIcons color="#FFFFFF" name="star" size={22} />
                </View>
              ) : (
                <View
                  style={{
                    alignItems: 'center',
                    backgroundColor: mountedItem.category === 'note' ? '#9333EA' : '#15181D',
                    borderRadius: 6,
                    height: 40,
                    justifyContent: 'center',
                    overflow: 'hidden',
                    width: 40,
                  }}
                >
                  {mountedItem.image ? (
                    <Image source={{ uri: mountedItem.image }} style={{ height: 40, width: 40 }} />
                  ) : mountedItem.category === 'geodrop' ? (
                    <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '800' }}>{mountedItem.glyph}</Text>
                  ) : (
                    <MaterialIcons
                      color="#FFFFFF"
                      name={mountedItem.category === 'note' ? 'forum' : DISCOVERY_CATEGORY_ICONS[mountedItem.category]}
                      size={20}
                    />
                  )}
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '600' }} numberOfLines={1}>
                  {mountedItem.title}
                </Text>
                <Text style={{ color: 'rgba(255,255,255,0.45)', fontSize: 12 }} numberOfLines={1}>
                  {mountedItem.subtitle}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 2 }}>
                <Text style={{ color: tint, fontSize: 14, fontWeight: '700' }}>{mountedItem.amountText}</Text>
                <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12 }}>{mountedItem.valueText}</Text>
              </View>
              <Pressable
                accessibilityLabel="Toggle saved"
                hitSlop={8}
                onPress={() => toggleSaved(mountedItem.id)}
                onTouchEnd={(event) => event.stopPropagation()}
                style={{ marginLeft: 2 }}
              >
                <MaterialIcons
                  color={mountedItem.saved ? '#FFFFFF' : 'rgba(255,255,255,0.55)'}
                  name={mountedItem.saved ? 'bookmark' : 'bookmark-border'}
                  size={20}
                />
              </Pressable>
            </View>
          </View>
        </View>
        <View style={{ flex: 1, paddingHorizontal: 20, zIndex: 1 }}>
          <DiscoverableItemDetail
            item={mountedItem}
            onPayNowVenue={onPayNowVenue}
            onRequestExpand={() => animateTo(fullHeight())}
            onScanGeodrop={onScanGeodrop}
          />
        </View>
        {/* Bottom-edge fade: detail content dissolves into the sheet bg at peek, gone at full. */}
        <Animated.View
          pointerEvents="none"
          style={{ bottom: 0, height: 120, left: 0, opacity: fadeOpacity, position: 'absolute', right: 0 }}
        >
          <Svg height={120} width="100%">
            <Defs>
              <LinearGradient id={fadeId} x1="0" x2="0" y1="0" y2="1">
                <Stop offset="0" stopColor={sheetBg} stopOpacity="0" />
                <Stop offset="1" stopColor={sheetBg} stopOpacity="1" />
              </LinearGradient>
            </Defs>
            <Rect fill={`url(#${fadeId})`} height="100%" width="100%" />
          </Svg>
        </Animated.View>
      </Animated.View>

      {/* CoinGecko attribution floats centered just above the sheet at its
          50% peek (~45vh), outside the popup content. */}
      {snapState === 'peek' &&
      (mountedItem.category === 'spend-spot' ||
        mountedItem.category === 'geodrop' ||
        (mountedItem.category === 'discovery' && mountedItem.metadata.subtype === 'token')) ? (
        <CoinGeckoAttribution placement="abovePopup" size="sm" />
      ) : null}
    </View>
  )
}
