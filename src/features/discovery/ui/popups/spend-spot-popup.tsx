import { Text, View } from 'react-native'

import { CoinGeckoAttribution } from '@/features/coingecko/ui/coingecko-attribution'
import type { DiscoverableItem } from '@/features/discovery/data/discoverable-items'
import { formatDistance, MetaRow, POPUP_MUTED, PopupCTA } from '@/features/discovery/ui/popups/popup-shared'
import { ItemTokenIntel } from '@/features/discovery/ui/popups/token-intel-block'

/** Spend-spot popup: a real-world venue that accepts a Solana token. */
export function SpendSpotPopup({
  item,
  onPayNow,
}: {
  item: Extract<DiscoverableItem, { category: 'spend-spot' }>
  /** Hands off to the Wallet Send sheet prefilled with this venue. */
  onPayNow?: (input: {
    mintAddress?: string | null
    recipientWallet: string
    tokenTicker: string
    venueTitle?: string
  }) => void
}) {
  const meta = item.metadata
  const intel = item.tokenIntel

  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 4 }}>
        <Text style={{ color: '#F59E0B', fontSize: 11, fontWeight: '800', letterSpacing: 1.4 }}>
          {(intel?.buildingName ?? meta.venueType).toUpperCase()}
        </Text>
        <Text style={{ color: '#FFFFFF', fontSize: 22, fontWeight: '800', lineHeight: 28 }}>{item.title}</Text>
        <Text style={{ color: POPUP_MUTED, fontSize: 14 }}>{item.subtitle}</Text>
        {intel?.livePriceUsd !== undefined ? (
          <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: '600' }}>
            {`${intel.ticker} · $${intel.livePriceUsd.toLocaleString(undefined, { maximumFractionDigits: intel.livePriceUsd < 1 ? 6 : 2 })}`}
          </Text>
        ) : null}
        <CoinGeckoAttribution size="sm" />
      </View>

      <ItemTokenIntel item={item} />

      <View style={{ borderTopColor: 'rgba(255,255,255,0.1)', borderTopWidth: 1, gap: 6, paddingTop: 12 }}>
        <MetaRow icon="store" label="Venue type" value={meta.venueType} />
        <MetaRow icon="location-on" label="Distance" value={formatDistance(item)} />
        {intel?.indoorFloor ? <MetaRow icon="meeting-room" label="Find it" value={intel.indoorFloor} /> : null}
      </View>

      <Text style={{ color: 'rgba(255,255,255,0.88)', fontSize: 14, lineHeight: 20 }}>{meta.description}</Text>

      <PopupCTA
        label="Pay Now"
        onPress={() =>
          onPayNow?.({
            mintAddress: intel?.mintAddress ?? null,
            recipientWallet: item.creatorWallet,
            tokenTicker: intel?.ticker ?? 'SOL',
            venueTitle: intel?.buildingName ?? meta.venueType,
          })
        }
      />
    </View>
  )
}
