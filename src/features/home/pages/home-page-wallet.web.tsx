import { Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { HomeUiHeader } from '@/features/home/ui/home-ui-header'
import { m3, m3Shape } from '@/features/shell/data-access/material3'
import { PressableScale } from '@/features/shell/ui/pressable-scale'

export function HomePageWallet() {
  const insets = useSafeAreaInsets()

  return (
    <View className="flex-1 bg-black">
      <HomeUiHeader subtitle="Your Solana wallet" title="Wallet" />
      <View
        className="flex-1"
        style={{ justifyContent: 'flex-end', paddingBottom: insets.bottom + 82, paddingHorizontal: 12 }}
      >
        <PressableScale
          style={{
            alignItems: 'center',
            backgroundColor: m3.surfaceContainer,
            borderRadius: m3Shape.cornerExtraLarge,
            paddingVertical: 18,
            width: '100%',
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '600' }}>Connect wallet</Text>
        </PressableScale>
      </View>
    </View>
  )
}
