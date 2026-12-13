import type { Address } from '@solana/kit'
import { ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import {
  BOOKMARKED_ITEMS,
  DISCOVERY_CATEGORIES,
  DISCOVERY_CATEGORY_ORDER,
} from '@/features/discovery/data/discoverable-items'
import { DiscoverableItemRow } from '@/features/discovery/ui/discoverable-item-row'
import { HomeUiHeader } from '@/features/home/ui/home-ui-header'
import { useSavedAssets } from '@/features/saved/data-access/use-saved-assets'
import { SavedAssetRow } from '@/features/saved/ui/saved-asset-row'
import { ShellUiActionButton } from '@/features/shell/ui/shell-ui-action-button'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { useMobileWalletAccount } from '@/features/wallet/data-access/use-mobile-wallet-account'
import { formatLamports } from '@/features/wallet/wallet-feature-balance'

const NO_WALLET_ADDRESS = '11111111111111111111111111111111' as Address

export function SavedFeatureEntry() {
  const insets = useSafeAreaInsets()
  const assets = useSavedAssets()
  const accountAddress = useMobileWalletAccount()
  const balance = useGetBalance(accountAddress ?? NO_WALLET_ADDRESS)
  const solAmountText =
    accountAddress && balance.data?.value !== undefined ? formatLamports(balance.data.value) : undefined

  return (
    <View className="flex-1 bg-black">
      <HomeUiHeader title="Bookmarks" />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ gap: 12, paddingBottom: 130 + insets.bottom, paddingHorizontal: 20, paddingTop: 8 }}
        showsVerticalScrollIndicator={false}
      >
        {assets.map((item) => (
          <SavedAssetRow amountText={item.symbol === 'SOL' ? solAmountText : undefined} item={item} key={item.symbol} />
        ))}
        {DISCOVERY_CATEGORY_ORDER.map((category) => {
          const items = BOOKMARKED_ITEMS.filter((item) => item.category === category)
          if (items.length === 0) return null
          const meta = DISCOVERY_CATEGORIES[category]
          return (
            <View className="gap-3" key={category}>
              <View className="flex-row items-center gap-2 px-1 pt-2">
                <View className="h-2 w-2 rounded-full" style={{ backgroundColor: meta.tint }} />
                <Text className="text-xs font-bold tracking-widest text-white/50 uppercase">{meta.label}</Text>
                <Text className="text-xs text-white/30">{items.length}</Text>
              </View>
              {items.map((item) => (
                <DiscoverableItemRow item={item} key={item.id} />
              ))}
            </View>
          )
        })}
      </ScrollView>
      <View
        pointerEvents="box-none"
        style={{
          bottom: insets.bottom + 82,
          left: 12,
          position: 'absolute',
          right: 12,
        }}
      >
        <ShellUiActionButton backgroundColor="#FFFFFF" textColor="#000000">
          Create group
        </ShellUiActionButton>
      </View>
    </View>
  )
}
