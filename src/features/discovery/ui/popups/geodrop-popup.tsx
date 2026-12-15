import { Text, View } from 'react-native'

import { CoinGeckoAttribution } from '@/features/coingecko/ui/coingecko-attribution'
import type { DiscoverableItem } from '@/features/discovery/data/discoverable-items'
import { claimGeodrop } from '@/features/discovery/data/discoverable-store'
import { truncateWallet } from '@/features/discovery/data/discoverable-items'
import { formatDistance, MetaRow, POPUP_MUTED, PopupCTA } from '@/features/discovery/ui/popups/popup-shared'
import { ItemTokenIntel } from '@/features/discovery/ui/popups/token-intel-block'

/** GeoDrop popup: the claim moment — token amount front and centre. */
export function GeodropPopup({
  item,
  onScanGeodrop,
}: {
  item: Extract<DiscoverableItem, { category: 'geodrop' }>
  onScanGeodrop?: (id: string) => void
}) {
  const meta = item.metadata
  const isQr = meta.kind === 'qr-marker'

  let ctaLabel = 'Claim Drop'
  let ctaDisabled = false
  if (meta.claimStatus === 'claimed') {
    ctaLabel = 'Claimed'
    ctaDisabled = true
  } else if (meta.claimStatus === 'locked') {
    ctaLabel = meta.unlockText ?? 'Locked'
    ctaDisabled = true
  } else if (meta.claimStatus === 'expired') {
    ctaLabel = 'Expired'
    ctaDisabled = true
  } else if (isQr) {
    ctaLabel = 'Scan to Claim'
  }

  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 4 }}>
        <View style={{ alignItems: 'baseline', flexDirection: 'row', gap: 8 }}>
          <Text style={{ color: '#14F195', fontSize: 28, fontWeight: '800' }}>{item.amountText}</Text>
          <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 16, fontWeight: '600' }}>{item.valueText}</Text>
        </View>
        <Text style={{ color: POPUP_MUTED, fontSize: 14 }}>{item.subtitle}</Text>
        <CoinGeckoAttribution size="sm" />
      </View>

      <View style={{ borderTopColor: 'rgba(255,255,255,0.1)', borderTopWidth: 1, gap: 6, paddingTop: 12 }}>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10, paddingVertical: 2 }}>
          <Text style={{ color: POPUP_MUTED, fontSize: 14 }}>Drop type</Text>
          <View
            style={{
              backgroundColor: 'rgba(20,241,149,0.16)',
              borderRadius: 999,
              marginLeft: 'auto',
              paddingHorizontal: 10,
              paddingVertical: 3,
            }}
          >
            <Text style={{ color: '#14F195', fontSize: 11, fontWeight: '800' }}>{isQr ? 'QR MARKER' : 'GPS'}</Text>
          </View>
        </View>
        <MetaRow icon="account-balance-wallet" label="Creator" value={truncateWallet(meta.creatorWallet)} />
        <ItemTokenIntel item={item} />
        <MetaRow icon="location-on" label="Distance" value={formatDistance(item)} />
        <MetaRow icon="schedule" label="Expiry" value={meta.expiresText ?? meta.unlockText ?? item.valueText} />
      </View>

      <PopupCTA
        disabled={ctaDisabled}
        label={ctaLabel}
        onPress={() => {
          if (isQr && meta.claimStatus === 'available') {
            onScanGeodrop?.(item.id)
          } else {
            claimGeodrop(item.id)
          }
        }}
      />
    </View>
  )
}
