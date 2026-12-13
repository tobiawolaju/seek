import { View } from 'react-native'

import { HomeUiHeader } from '@/features/home/ui/home-ui-header'
import { WalletFeatureEntry } from '@/features/wallet/wallet-feature-entry'

export function HomePageWallet() {
  return (
    <View className="flex-1 bg-black">
      <HomeUiHeader title="My Collections" />
      <View className="flex-1">
        <WalletFeatureEntry />
      </View>
    </View>
  )
}
