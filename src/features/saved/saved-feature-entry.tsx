import { useMemo, useState } from 'react'
import { Pressable, ScrollView, Text, View, type LayoutChangeEvent, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import {
  DISCOVERY_CATEGORIES,
  DISCOVERY_CATEGORY_ORDER,
  type DiscoverableCategory,
} from '@/features/discovery/data/discoverable-items'
import { useDiscoverableItems } from '@/features/discovery/data/discoverable-store'
import { DropsSelectedSheet } from '@/features/drops/ui/drops-selected-sheet'
import { DiscoverableItemRow } from '@/features/discovery/ui/discoverable-item-row'
import { HomeUiHeader } from '@/features/home/ui/home-ui-header'

type CategoryFilter = DiscoverableCategory | 'all'

const ALL_FILTER: { key: CategoryFilter; label: string } = {
  key: 'all',
  label: 'All',
}

/** Same floating slot + height as the map filter pills (58px). */
const SLOT_BOTTOM_OFFSET = 82
const SLOT_HEIGHT = 58
const FILTER_MAX_WIDTH = 420

/** Soft edge fade so pills dissolve at the parent boundary (see map rail). */
const FILTER_EDGE_FADE_STYLE = {
  maskImage: 'linear-gradient(to right, transparent 0px, black 24px, black calc(100% - 24px), transparent 100%)',
} as unknown as ViewStyle

export function SavedFeatureEntry({
  onClaimSeekPoint,
  onPayNowVenue,
  onScanGeodrop,
  onSheetOpenChange,
}: {
  onClaimSeekPoint?: () => void
  onPayNowVenue?: (input: {
    mintAddress?: string | null
    recipientWallet: string
    tokenTicker: string
    venueTitle?: string
  }) => void
  onScanGeodrop?: (id: string) => void
  onSheetOpenChange?: (open: boolean) => void
}) {
  const insets = useSafeAreaInsets()
  const allItems = useDiscoverableItems()
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const filters = useMemo(
    () => [
      ALL_FILTER,
      ...DISCOVERY_CATEGORY_ORDER.map((key) => ({
        key: key as CategoryFilter,
        label: DISCOVERY_CATEGORIES[key].label,
      })),
    ],
    [],
  )

  const visibleBookmarks = useMemo(
    () =>
      allItems
        .filter((item) => item.saved && (categoryFilter === 'all' || item.category === categoryFilter))
        .sort((a, b) => (a.savedAgoHours ?? 0) - (b.savedAgoHours ?? 0)),
    [allItems, categoryFilter],
  )

  const selectedItem = selectedId ? (allItems.find((item) => item.id === selectedId) ?? null) : null

  // Scroll fade: items near the top of the viewport stay fully opaque;
  // items approaching the bottom edge fade down to 0.3 opacity.
  const [scrollY, setScrollY] = useState(0)
  const [viewportHeight, setViewportHeight] = useState(0)
  const [itemLayouts, setItemLayouts] = useState<Record<string, { height: number; y: number }>>({})

  const recordLayout = (key: string) => (event: LayoutChangeEvent) => {
    const { height, y } = event.nativeEvent.layout
    setItemLayouts((previous) =>
      previous[key]?.y === y && previous[key]?.height === height ? previous : { ...previous, [key]: { height, y } },
    )
  }

  const opacityFor = (key: string) => {
    const layout = itemLayouts[key]
    if (!layout || viewportHeight <= 0) return 1
    const bottomOnScreen = layout.y + layout.height - scrollY
    const fadeStart = viewportHeight * 0.5
    if (bottomOnScreen <= fadeStart) return 1
    const t = Math.min((bottomOnScreen - fadeStart) / (viewportHeight - fadeStart || 1), 1)
    return 1 - 0.7 * t
  }

  return (
    <View className="flex-1 bg-black">
      <HomeUiHeader title="Bookmarks" />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ gap: 12, paddingBottom: 130 + insets.bottom, paddingHorizontal: 20, paddingTop: 8 }}
        onLayout={(event) => setViewportHeight(event.nativeEvent.layout.height)}
        onScroll={(event) => setScrollY(event.nativeEvent.contentOffset.y)}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        {/* Mixed chronological feed — newest saves first, categories interleaved. */}
        {visibleBookmarks.map((item) => (
          <View key={item.id} onLayout={recordLayout(item.id)} style={{ opacity: opacityFor(item.id) }}>
            <DiscoverableItemRow item={item} onPress={() => setSelectedId(item.id)} />
          </View>
        ))}
      </ScrollView>
      {/* Actual filter rail in the floating bottom slot (centered, max-width). */}
      <View
        className="absolute"
        pointerEvents="box-none"
        style={{
          alignItems: 'center',
          bottom: insets.bottom + SLOT_BOTTOM_OFFSET,
          left: 0,
          right: 0,
        }}
      >
        <View style={{ maxWidth: FILTER_MAX_WIDTH, width: '100%' }}>
          <ScrollView
            style={FILTER_EDGE_FADE_STYLE}
            contentContainerStyle={{
              alignItems: 'center',
              flexGrow: 1,
              gap: 8,
              height: SLOT_HEIGHT,
              justifyContent: 'center',
              paddingHorizontal: 12,
            }}
            horizontal
            showsHorizontalScrollIndicator={false}
          >
            {filters.map((filter) => {
              const selected = filter.key === categoryFilter
              return (
                <Pressable
                  key={filter.key}
                  onPress={() => setCategoryFilter(filter.key)}
                  style={{
                    alignItems: 'center',
                    backgroundColor: selected ? '#9945FF' : 'rgba(10,12,14,0.95)',
                    borderColor: 'rgba(255,255,255,0.14)',
                    borderRadius: 999,
                    borderWidth: selected ? 0 : 1,
                    height: SLOT_HEIGHT,
                    justifyContent: 'center',
                    minWidth: 92,
                    paddingHorizontal: 18,
                  }}
                >
                  <Text
                    style={{
                      color: selected ? '#FFFFFF' : 'rgba(255,255,255,0.88)',
                      fontSize: 15,
                      fontWeight: '600',
                    }}
                  >
                    {filter.label}
                  </Text>
                </Pressable>
              )
            })}
          </ScrollView>
        </View>
      </View>
      <DropsSelectedSheet
        item={selectedItem}
        onClaimSeekPoint={onClaimSeekPoint}
        onClose={() => setSelectedId(null)}
        onPayNowVenue={onPayNowVenue}
        onScanGeodrop={onScanGeodrop}
        onVisibilityChange={onSheetOpenChange}
      />
    </View>
  )
}
