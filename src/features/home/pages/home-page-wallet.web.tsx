import { Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { HomeUiHeader } from '@/features/home/ui/home-ui-header'
import { m3Shape } from '@/features/shell/data-access/material3'
import { PressableScale } from '@/features/shell/ui/pressable-scale'
import { clearSendPrefill, useSendPrefill } from '@/features/wallet/data-access/send-prefill-store'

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
  const prefill = useSendPrefill()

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
        <View style={{ gap: 12, maxWidth: 420, width: '100%' }}>
          {prefill ? (
            <View
              style={{
                backgroundColor: 'rgba(153,69,255,0.18)',
                borderRadius: 16,
                gap: 4,
                padding: 14,
              }}
            >
              <Text style={{ color: '#F59E0B', fontSize: 14, fontWeight: '700' }}>
                {prefill.venueTitle ? `Paying ${prefill.venueTitle}` : 'Payment prefilled'}
              </Text>
              <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13 }}>
                {`${prefill.tokenTicker} → ${prefill.recipientWallet.slice(0, 4)}…${prefill.recipientWallet.slice(-4)}`}
              </Text>
              <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12 }}>
                Web preview — install the APK to sign & send via your wallet.
              </Text>
              <PressableScale onPress={clearSendPrefill}>
                <Text style={{ color: '#B388FF', fontSize: 12, fontWeight: '700' }}>Dismiss</Text>
              </PressableScale>
            </View>
          ) : null}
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
