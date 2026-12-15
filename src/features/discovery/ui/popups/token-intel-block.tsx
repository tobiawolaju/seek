import { Text, View } from 'react-native'

import { CoinGeckoAttribution } from '@/features/coingecko/ui/coingecko-attribution'
import type { DiscoverableItem, TokenIntel } from '@/features/discovery/data/discoverable-items'
import { useTokenIntel } from '@/features/discovery/data/use-token-intel'

function recyclingColor(risk: string | undefined): string {
  if (!risk) return 'rgba(255,255,255,0.55)'
  if (risk.startsWith('High')) return '#F87171'
  if (risk.startsWith('Moderate')) return '#FBBF24'
  return '#14F195'
}

/** ★ line + audit score + recycling badge for a token intel block. */
export function TokenIntelBlock({ compact = false, intel }: { compact?: boolean; intel: TokenIntel | undefined }) {
  if (!intel) return null
  const stars =
    intel.starRating !== undefined ? '★'.repeat(Math.max(0, Math.min(5, Math.round(intel.starRating)))) : null

  return (
    <View style={{ gap: compact ? 2 : 6 }}>
      <View style={{ alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {stars ? (
          <Text style={{ color: '#FBBF24', fontSize: compact ? 12 : 14, fontWeight: '700' }}>
            {`${stars} ${intel.starRating?.toFixed(1)}`}
          </Text>
        ) : null}
        {intel.auditScore !== undefined ? (
          <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: compact ? 12 : 13, fontWeight: '700' }}>
            {`Audit: ${intel.auditScore}/100`}
          </Text>
        ) : null}
        {intel.recyclingRisk ? (
          <View
            style={{
              backgroundColor: `${recyclingColor(intel.recyclingRisk)}26`,
              borderRadius: 999,
              paddingHorizontal: 8,
              paddingVertical: 2,
            }}
          >
            <Text
              style={{ color: recyclingColor(intel.recyclingRisk), fontSize: compact ? 10 : 11, fontWeight: '700' }}
            >
              {intel.recyclingRisk}
            </Text>
          </View>
        ) : null}
      </View>

      {!compact ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {(intel.acceptedFor ?? []).map((accepted) => (
            <View
              key={accepted}
              style={{
                backgroundColor: 'rgba(255,255,255,0.08)',
                borderRadius: 999,
                paddingHorizontal: 10,
                paddingVertical: 4,
              }}
            >
              <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '600' }}>{accepted}</Text>
            </View>
          ))}
          {/* Attribution rides as the last pill in the same wrapping row. */}
          <CoinGeckoAttribution placement="inline" size="sm" />
        </View>
      ) : null}

      {!compact && intel.coingeckoSummary ? (
        <Text style={{ color: 'rgba(255,255,255,0.55)', fontSize: 12, lineHeight: 17 }}>{intel.coingeckoSummary}</Text>
      ) : null}
    </View>
  )
}

/** Token intel block bound to an item, refreshed live via the proxy endpoint. */
export function ItemTokenIntel({ compact = false, item }: { compact?: boolean; item: DiscoverableItem }) {
  const intel = useTokenIntel(item)
  if (!intel) return null
  return <TokenIntelBlock compact={compact} intel={intel} />
}
