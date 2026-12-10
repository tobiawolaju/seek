import { View } from 'react-native'

import { HomeUiHeader } from '@/features/home/ui/home-ui-header'
import { WalletFeatureEntry } from '@/features/wallet/wallet-feature-entry'

export function HomePageWallet() {
  return (
    <View className="flex-1 bg-black">
      <HomeUiHeader subtitle="Your Solana wallet" title="Wallet" />
      <View className="flex-1" style={{ paddingBottom: 96 }}>
        <WalletFeatureEntry />
      </View>
    </View>
  )
}
