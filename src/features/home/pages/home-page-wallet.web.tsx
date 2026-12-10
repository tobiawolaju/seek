import { Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { m3, m3Shape } from '@/features/shell/data-access/material3'

export function HomePageWallet() {
  const insets = useSafeAreaInsets()

  return (
    <View className="flex-1 bg-black" style={{ paddingTop: insets.top + 12 }}>
      <View
        className="flex-1"
        style={{ justifyContent: 'flex-end', paddingBottom: insets.bottom + 82, paddingHorizontal: 12 }}
      >
        <Pressable
          style={{
            alignItems: 'center',
            backgroundColor: m3.surfaceContainer,
            borderRadius: m3Shape.cornerExtraLarge,
            paddingVertical: 18,
            width: '100%',
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '600' }}>Connect wallet</Text>
        </Pressable>
      </View>
    </View>
  )
}
