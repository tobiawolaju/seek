import type { Address } from '@solana/kit'
import { useMemo, useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import {
  BOOKMARKED_ITEMS,
  DISCOVERY_CATEGORIES,
  DISCOVERY_CATEGORY_ORDER,
  type DiscoverableCategory,
} from '@/features/discovery/data/discoverable-items'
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

export function SavedFeatureEntry() {
  const insets = useSafeAreaInsets()
  const assets = useSavedAssets()
  const accountAddress = useMobileWalletAccount()
  const balance = useGetBalance(accountAddress ?? NO_WALLET_ADDRESS)
  const solAmountText =
    accountAddress && balance.data?.value !== undefined ? formatLamports(balance.data.value) : undefined
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all')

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
      BOOKMARKED_ITEMS.filter((item) => categoryFilter === 'all' || item.category === categoryFilter).sort(
        (a, b) => (a.savedAgoHours ?? 0) - (b.savedAgoHours ?? 0),
      ),
    [categoryFilter],
  )

  return (
    <View className="flex-1 bg-black">
      <HomeUiHeader title="Bookmarks" />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ gap: 12, paddingBottom: 130 + insets.bottom, paddingHorizontal: 20, paddingTop: 8 }}
        showsVerticalScrollIndicator={false}
      >
        {categoryFilter === 'all'
          ? assets.map((item) => (
              <SavedAssetRow
                amountText={item.symbol === 'SOL' ? solAmountText : undefined}
                item={item}
                key={item.symbol}
              />
            ))
          : null}
        {/* Mixed chronological feed — newest saves first, categories interleaved. */}
        {visibleBookmarks.map((item) => (
          <DiscoverableItemRow item={item} key={item.id} />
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
                    backgroundColor: selected ? '#FFFFFF' : 'rgba(10,12,14,0.78)',
                    borderColor: 'rgba(255,255,255,0.14)',
                    borderRadius: 999,
                    borderWidth: selected ? 0 : 1,
                    height: SLOT_HEIGHT,
                    justifyContent: 'center',
                    paddingHorizontal: 18,
                  }}
                >
                  <Text
                    style={{
                      color: selected ? '#0B0F0D' : 'rgba(255,255,255,0.88)',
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
    </View>
  )
}
