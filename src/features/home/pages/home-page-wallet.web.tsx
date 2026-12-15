import { Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { HomeUiHeader } from '@/features/home/ui/home-ui-header'
import { m3Shape } from '@/features/shell/data-access/material3'
import { PressableScale } from '@/features/shell/ui/pressable-scale'

export function HomePageWallet({
  onScanAddressRequest,
  scannedAddress,
}: {
  onScanAddressRequest?: () => void
  scannedAddress?: string | null
} = {}) {
  void onScanAddressRequest
  void scannedAddress
  const insets = useSafeAreaInsets()

  return (
    <View className="flex-1 bg-black">
      <HomeUiHeader title="My Portfolio" />
      <View
        className="flex-1"
        style={{
          alignItems: 'center',
          justifyContent: 'flex-end',
          paddingBottom: insets.bottom + 82,
          paddingHorizontal: 12,
        }}
      >
        <View style={{ maxWidth: 420, width: '100%' }}>
          <PressableScale
            style={{
              alignItems: 'center',
              backgroundColor: 'rgba(10,12,14,0.95)',
              borderRadius: m3Shape.cornerExtraLarge,
              paddingVertical: 18,
              width: '100%',
            }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '600' }}>Connect Wallet</Text>
          </PressableScale>
        </View>
      </View>
    </View>
  )
}
