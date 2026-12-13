import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useEffect, useRef, useState } from 'react'
import { Animated, Dimensions, Pressable, ScrollView, Text, View, type GestureResponderEvent } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { DISCOVERY_CATEGORIES, type DiscoverableItem } from '@/features/discovery/data/discoverable-items'
import { DISCOVERY_CATEGORY_ICONS, DiscoverableItemDetail } from '@/features/discovery/ui/discoverable-item-detail'

type Snap = 'closed' | 'peek' | 'full'

const peekHeight = () => Dimensions.get('window').height * 0.5
const fullHeight = () => Dimensions.get('window').height

/**
 * Selected-item bottom sheet for the map. Two snap points — half screen
 * (50vh, partially open) and full screen (100vh) — with drag/flick gestures
 * on the header and tap-to-toggle. Solid dark background at every snap;
 * while open, the parent hides the tab bar and category filters.
 */
export function DropsSelectedSheet({
  item,
  onClose,
  onVisibilityChange,
}: {
  item: DiscoverableItem | null
  onClose: () => void
  onVisibilityChange?: (open: boolean) => void
}) {
  const insets = useSafeAreaInsets()
  const [heightAnim] = useState(() => new Animated.Value(0))
  const [mountedItem, setMountedItem] = useState<DiscoverableItem | null>(null)
  const [prevItemKey, setPrevItemKey] = useState<string | null>(null)

  const snapRef = useRef<Snap>('closed')
  const currentHeightRef = useRef(0)
  const startYRef = useRef(0)
  const startHeightRef = useRef(0)
  const startTimeRef = useRef(0)
  const onCloseRef = useRef(onClose)
  const onVisibilityRef = useRef(onVisibilityChange)

  useEffect(() => {
    onCloseRef.current = onClose
    onVisibilityRef.current = onVisibilityChange
  }, [onClose, onVisibilityChange])

  // Keep the last item mounted while the sheet animates closed.
  const itemKey = item?.id ?? null
  if (itemKey !== prevItemKey) {
    setPrevItemKey(itemKey)
    if (item) setMountedItem(item)
  }

  const animateTo = (target: number) => {
    Animated.timing(heightAnim, { duration: 260, toValue: target, useNativeDriver: false }).start(() => {
      currentHeightRef.current = target
      if (target <= 0) {
        snapRef.current = 'closed'
        setMountedItem(null)
      } else {
        snapRef.current = target >= fullHeight() - 1 ? 'full' : 'peek'
      }
    })
  }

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

  const handleTouchStart = (event: GestureResponderEvent) => {
    startYRef.current = event.nativeEvent.pageY
    startHeightRef.current = currentHeightRef.current
    startTimeRef.current = event.nativeEvent.timestamp
  }

  const handleTouchMove = (event: GestureResponderEvent) => {
    const pageY = event.nativeEvent.pageY
    const next = Math.min(Math.max(startHeightRef.current + (startYRef.current - pageY), 0), fullHeight())
    currentHeightRef.current = next
    heightAnim.setValue(next)
  }

  const handleTouchEnd = (event: GestureResponderEvent) => {
    const dy = event.nativeEvent.pageY - startYRef.current
    const duration = Math.max(event.nativeEvent.timestamp - startTimeRef.current, 1)
    const height = currentHeightRef.current
    const isTap = Math.abs(dy) < 8 && duration < 300
    if (isTap) {
      animateTo(snapRef.current === 'full' ? peekHeight() : fullHeight())
      return
    }
    const velocity = dy / duration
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
  const backdropOpacity = heightAnim.interpolate({
    inputRange: [0, peekHeight()],
    outputRange: [0, 0.45],
  })
  const iconColor = mountedItem.category === 'seek-points' ? '#1C1033' : '#FFFFFF'

  return (
    <View className="absolute inset-0" pointerEvents="box-none">
      <Animated.View
        className="absolute inset-0 bg-black"
        pointerEvents={item ? 'auto' : 'none'}
        style={{ opacity: backdropOpacity }}
      >
        <Pressable className="flex-1" onPress={onClose} />
      </Animated.View>
      <Animated.View
        className="absolute right-0 bottom-0 left-0 overflow-hidden rounded-t-3xl"
        style={{ backgroundColor: '#14171C', height: heightAnim, paddingBottom: insets.bottom + 12 }}
      >
        <View className="flex-row items-start px-5">
          <View
            className="flex-1"
            onTouchEnd={handleTouchEnd}
            onTouchMove={handleTouchMove}
            onTouchStart={handleTouchStart}
            style={{ touchAction: 'none' }}
          >
            <View className="items-center pt-2.5 pb-1">
              <View className="h-1 w-9 rounded-full bg-white/25" />
            </View>
            <View className="flex-row items-center gap-3 pt-2 pb-3">
              <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: tint }}>
                <MaterialIcons color={iconColor} name={DISCOVERY_CATEGORY_ICONS[mountedItem.category]} size={20} />
              </View>
              <View className="flex-1">
                <Text className="text-base font-semibold text-white" numberOfLines={1}>
                  {mountedItem.title}
                </Text>
                <Text className="text-xs text-white/45" numberOfLines={1}>
                  {mountedItem.subtitle}
                </Text>
              </View>
              <View className="items-end gap-0.5">
                <Text className="text-sm font-bold" style={{ color: tint }}>
                  {mountedItem.amountText}
                </Text>
                <Text className="text-xs text-white/50">{mountedItem.valueText}</Text>
              </View>
            </View>
          </View>
          <Pressable
            accessibilityLabel="Close details"
            hitSlop={8}
            onPress={onClose}
            style={{ marginLeft: 6, marginTop: 18 }}
          >
            <MaterialIcons color="rgba(255,255,255,0.55)" name="close" size={20} />
          </Pressable>
        </View>
        <ScrollView
          className="flex-1 px-5"
          contentContainerStyle={{ paddingBottom: 8 }}
          showsVerticalScrollIndicator={false}
        >
          <DiscoverableItemDetail item={mountedItem} />
        </ScrollView>
      </Animated.View>
    </View>
  )
}
