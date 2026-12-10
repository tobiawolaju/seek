import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { WalletFeatureEntry } from '@/features/wallet/wallet-feature-entry'

export function HomePageWallet() {
  const insets = useSafeAreaInsets()

  return (
    <View className="flex-1 bg-black" style={{ paddingTop: insets.top + 12 }}>
      <View className="flex-1" style={{ paddingBottom: 96 }}>
        <WalletFeatureEntry />
      </View>
    </View>
  )
}
