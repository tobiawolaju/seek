import { Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { DiscoverableItem } from '@/features/discovery/data/discoverable-items'
import { addItem, claimGeodrop, useDiscoverableItems } from '@/features/discovery/data/discoverable-store'
import { useTokenIntel } from '@/features/discovery/data/use-token-intel'

/**
 * Compact floating AR card for the nearest spend-spot / GeoDrop to the map
 * centre (the camera has no GPS fix in the dummy setup, so "nearby" is by
 * seed offset). Spend spots show venue + ★ rating + audit and a Pay Now
 * trigger; GeoDrops show amount/USD and a Pick Up Drop claim trigger
 * (GPS drops claim immediately; QR drops claim on marker lock). A
 * "Drop Token Here" pill places a new GeoDrop at the current spot.
 */
function ArSpotCardInner({
  item,
  onPayNowVenue,
}: {
  item: DiscoverableItem
  onPayNowVenue?: (input: {
    mintAddress?: string | null
    recipientWallet: string
    tokenTicker: string
    venueTitle?: string
  }) => void
}) {
  const intel = useTokenIntel(item)
  const isSpend = item.category === 'spend-spot'
  const isQrDrop = item.category === 'geodrop' && item.metadata.kind === 'qr-marker'

  return (
    <View
      pointerEvents="auto"
      style={{
        backgroundColor: 'rgba(10,12,14,0.88)',
        borderColor: 'rgba(255,255,255,0.16)',
        borderRadius: 16,
        borderWidth: 1,
        gap: 4,
        padding: 12,
      }}
    >
      <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }} numberOfLines={1}>
        {isSpend ? (intel?.buildingName ?? item.title) : item.title}
      </Text>
      <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12 }} numberOfLines={1}>
        {isSpend ? item.subtitle : `${item.amountText} · ${item.valueText}`}
      </Text>
      {intel ? (
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
          {intel.starRating !== undefined ? (
            <Text style={{ color: '#FBBF24', fontSize: 12, fontWeight: '700' }}>
              {`★ ${intel.starRating.toFixed(1)}`}
            </Text>
          ) : null}
          {intel.auditScore !== undefined ? (
            <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '600' }}>
              {`Audit: ${intel.auditScore}/100`}
            </Text>
          ) : null}
          <Text style={{ color: 'rgba(255,255,255,0.55)', fontSize: 11 }}>{intel.ticker}</Text>
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={
          isSpend
            ? () =>
                onPayNowVenue?.({
                  mintAddress: intel?.mintAddress ?? null,
                  recipientWallet: item.creatorWallet,
                  tokenTicker: intel?.ticker ?? 'SOL',
                  venueTitle: intel?.buildingName ?? item.title,
                })
            : isQrDrop
              ? undefined
              : () => claimGeodrop(item.id)
        }
        style={{
          alignItems: 'center',
          backgroundColor: isSpend ? '#F59E0B' : '#14F195',
          borderRadius: 999,
          marginTop: 6,
          paddingVertical: 8,
        }}
      >
        <Text style={{ color: '#000000', fontSize: 13, fontWeight: '800' }}>
          {isSpend ? 'Pay Now' : isQrDrop ? 'Point to Claim' : 'Pick Up Drop'}
        </Text>
      </Pressable>
    </View>
  )
}

/** Nearest spend-spot/GeoDrop to the map centre (dummy "nearby" until GPS lands in the AR view). */
export function findNearestSpot(items: DiscoverableItem[]): DiscoverableItem | undefined {
  return items
    .filter((item) => item.category === 'spend-spot' || item.category === 'geodrop')
    .sort((a, b) => a.latOffset ** 2 + a.lngOffset ** 2 - (b.latOffset ** 2 + b.lngOffset ** 2))[0]
}

/** "Drop Token Here" pill: places a new GeoDrop at the current spot. */
export function ArDropPill() {
  const insets = useSafeAreaInsets()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => addItem('geodrop')}
      style={{
        alignItems: 'center',
        backgroundColor: 'rgba(10,12,14,0.95)',
        borderColor: 'rgba(255,255,255,0.14)',
        borderRadius: 999,
        borderWidth: 1,
        bottom: insets.bottom + 176,
        height: 58,
        justifyContent: 'center',
        position: 'absolute',
        right: 12,
        width: 210,
      }}
    >
      <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '600' }}>Drop Token Here</Text>
    </Pressable>
  )
}

export function ArSpotCard({
  onPayNowVenue,
}: {
  onPayNowVenue?: (input: {
    mintAddress?: string | null
    recipientWallet: string
    tokenTicker: string
    venueTitle?: string
  }) => void
}) {
  const insets = useSafeAreaInsets()
  const items = useDiscoverableItems()
  const nearest = findNearestSpot(items)

  return (
    <>
      {nearest ? (
        <View
          pointerEvents="box-none"
          style={{
            alignItems: 'center',
            left: 0,
            paddingHorizontal: 16,
            position: 'absolute',
            right: 0,
            top: insets.top + 12,
          }}
        >
          <View style={{ maxWidth: 420, width: '100%' }}>
            <ArSpotCardInner item={nearest} onPayNowVenue={onPayNowVenue} />
          </View>
        </View>
      ) : null}

      <ArDropPill />
    </>
  )
}
