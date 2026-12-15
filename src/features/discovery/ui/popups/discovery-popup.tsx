import { Text, View } from 'react-native'

import { CoinGeckoAttribution } from '@/features/coingecko/ui/coingecko-attribution'
import type { DiscoverableItem } from '@/features/discovery/data/discoverable-items'
import { MetaRow, POPUP_MUTED, PopupCTA } from '@/features/discovery/ui/popups/popup-shared'

const DISCOVERY_SKY = '#38BDF8'
const UP_GREEN = '#14F195'
const DOWN_RED = '#F87171'

/** Discovery popup: adapts to token/market vs informational subtypes. */
export function DiscoveryPopup({ item }: { item: Extract<DiscoverableItem, { category: 'discovery' }> }) {
  const meta = item.metadata

  if (meta.subtype === 'token') {
    const changeUp = meta.changeText.trim().startsWith('+')
    return (
      <View style={{ gap: 16 }}>
        <View style={{ gap: 4 }}>
          <Text style={{ color: DISCOVERY_SKY, fontSize: 11, fontWeight: '800', letterSpacing: 1.4 }}>
            {meta.ticker}
          </Text>
          <View style={{ alignItems: 'baseline', flexDirection: 'row', gap: 10 }}>
            <Text style={{ color: '#FFFFFF', fontSize: 28, fontWeight: '800' }}>{meta.priceText}</Text>
            <Text style={{ color: changeUp ? UP_GREEN : DOWN_RED, fontSize: 18, fontWeight: '700' }}>
              {meta.changeText}
            </Text>
          </View>
          <Text style={{ color: POPUP_MUTED, fontSize: 14 }}>{item.subtitle}</Text>
          <CoinGeckoAttribution size="sm" />
        </View>

        <View style={{ borderTopColor: 'rgba(255,255,255,0.1)', borderTopWidth: 1, gap: 6, paddingTop: 12 }}>
          <MetaRow icon="show-chart" label="Market" value={meta.marketInfo} />
          <MetaRow icon="schedule" label="Updated" value={meta.timestampText} />
          <MetaRow icon="source" label="Source" value={meta.source} />
        </View>

        <PopupCTA label="Learn More" />
      </View>
    )
  }

  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 8 }}>
        <Text style={{ color: DISCOVERY_SKY, fontSize: 11, fontWeight: '800', letterSpacing: 1.4 }}>
          {(item.badge ?? 'Discovery').toUpperCase()}
        </Text>
        <Text style={{ color: 'rgba(255,255,255,0.92)', fontSize: 16, lineHeight: 24 }}>{meta.explanation}</Text>
      </View>

      <View style={{ borderTopColor: 'rgba(255,255,255,0.1)', borderTopWidth: 1, gap: 6, paddingTop: 12 }}>
        <MetaRow icon="schedule" label="Time" value={meta.timestampText} />
        <MetaRow icon="source" label="Source" value={meta.source} />
      </View>

      <PopupCTA label="Learn More" />
    </View>
  )
}
