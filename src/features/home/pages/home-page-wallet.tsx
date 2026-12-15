import { View } from 'react-native'

import { HomeUiHeader } from '@/features/home/ui/home-ui-header'
import { WalletFeatureEntry } from '@/features/wallet/wallet-feature-entry'

export function HomePageWallet({
  onScanAddressRequest,
  scannedAddress,
}: {
  onScanAddressRequest?: () => void
  scannedAddress?: string | null
}) {
  return (
    <View className="flex-1 bg-black">
      <HomeUiHeader title="My Portfolio" />
      <View className="flex-1">
        <WalletFeatureEntry onScanAddressRequest={onScanAddressRequest} scannedAddress={scannedAddress} />
      </View>
    </View>
  )
}
