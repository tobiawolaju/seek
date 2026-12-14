import type { Address } from '@solana/kit'
import { useMemo, useState } from 'react'
import { Pressable, ScrollView, Text, View, type LayoutChangeEvent } from 'react-native'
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
import { useSavedAssets } from '@/features/saved/data-access/use-saved-assets'
import { SavedAssetRow } from '@/features/saved/ui/saved-asset-row'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { useMobileWalletAccount } from '@/features/wallet/data-access/use-mobile-wallet-account'
import { formatLamports } from '@/features/wallet/wallet-feature-balance'

const NO_WALLET_ADDRESS = '11111111111111111111111111111111' as Address

type CategoryFilter = DiscoverableCategory | 'all'

const ALL_FILTER: { key: CategoryFilter; label: string } = {
  key: 'all',
  label: 'All',
}

/** Same floating slot + height as the map filter pills (58px). */
const SLOT_BOTTOM_OFFSET = 82
const SLOT_HEIGHT = 58
const FILTER_MAX_WIDTH = 560

export function SavedFeatureEntry({
  onScanGeodrop,
  onSheetOpenChange,
}: {
  onScanGeodrop?: (id: string) => void
  onSheetOpenChange?: (open: boolean) => void
}) {
  const insets = useSafeAreaInsets()
  const allItems = useDiscoverableItems()
  const assets = useSavedAssets()
  const accountAddress = useMobileWalletAccount()
  const balance = useGetBalance(accountAddress ?? NO_WALLET_ADDRESS)
  const solAmountText =
    accountAddress && balance.data?.value !== undefined ? formatLamports(balance.data.value) : undefined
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
      <HomeUiHeader title="My Engagements" />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ gap: 12, paddingBottom: 130 + insets.bottom, paddingHorizontal: 20, paddingTop: 8 }}
        onLayout={(event) => setViewportHeight(event.nativeEvent.layout.height)}
        onScroll={(event) => setScrollY(event.nativeEvent.contentOffset.y)}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        {categoryFilter === 'all'
          ? assets.map((item) => (
              <View
                key={item.symbol}
                onLayout={recordLayout(`asset-${item.symbol}`)}
                style={{ opacity: opacityFor(`asset-${item.symbol}`) }}
              >
                <SavedAssetRow amountText={item.symbol === 'SOL' ? solAmountText : undefined} item={item} />
              </View>
            ))
          : null}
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
            contentContainerStyle={{ alignItems: 'center', gap: 8, height: SLOT_HEIGHT, paddingHorizontal: 12 }}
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
                    backgroundColor: selected ? '#9945FF' : 'rgba(10,12,14,0.78)',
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
        onClose={() => setSelectedId(null)}
        onScanGeodrop={onScanGeodrop}
        onVisibilityChange={onSheetOpenChange}
      />
    </View>
  )
}
