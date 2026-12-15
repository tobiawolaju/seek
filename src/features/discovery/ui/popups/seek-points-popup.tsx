import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Text, View } from 'react-native'

import type { DiscoverableItem } from '@/features/discovery/data/discoverable-items'
import { claimSeekReward } from '@/features/discovery/data/discoverable-store'
import { MetaRow, PopupCTA } from '@/features/discovery/ui/popups/popup-shared'

const SEEK_GREEN = '#4BCC00'
const SEEK_YELLOW = '#FFD60A'

/** Seek Points popup: an achievement/rewards surface, not a token card. */
export function SeekPointsPopup({
  item,
  onClaim,
}: {
  item: Extract<DiscoverableItem, { category: 'seek-points' }>
  /** Claim hands off to the Scanner (camera) tab. */
  onClaim?: () => void
}) {
  const meta = item.metadata
  const claimed = meta.rewardClaimed === true

  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 10 }}>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12 }}>
          <View
            style={{
              alignItems: 'center',
              backgroundColor: SEEK_YELLOW,
              borderRadius: 999,
              height: 44,
              justifyContent: 'center',
              width: 44,
            }}
          >
            <MaterialIcons color={SEEK_GREEN} name="star" size={24} />
          </View>
          <View>
            <Text style={{ color: '#FFFFFF', fontSize: 28, fontWeight: '800' }}>
              {meta.points.toLocaleString()}
              <Text style={{ color: SEEK_GREEN, fontSize: 16, fontWeight: '700' }}> pts</Text>
            </Text>
            <Text style={{ color: 'rgba(255,255,255,0.55)', fontSize: 13 }}>{item.subtitle}</Text>
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: 'rgba(255,255,255,0.55)', fontSize: 12, fontWeight: '700', letterSpacing: 0.8 }}>
              LEVEL {meta.level}
            </Text>
            <Text style={{ color: SEEK_GREEN, fontSize: 12, fontWeight: '700' }}>
              {Math.round(meta.progress * 100)}%
            </Text>
          </View>
          <View style={{ backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 999, height: 8, overflow: 'hidden' }}>
            <View
              style={{
                backgroundColor: SEEK_GREEN,
                borderRadius: 999,
                height: '100%',
                width: `${Math.round(meta.progress * 100)}%`,
              }}
            />
          </View>
        </View>
      </View>

      <View style={{ borderTopColor: 'rgba(255,255,255,0.1)', borderTopWidth: 1, gap: 6, paddingTop: 12 }}>
        {meta.streakDays !== undefined ? (
          <MetaRow icon="local-fire-department" label="Streak" value={`${meta.streakDays} days`} />
        ) : null}
        {meta.discoveries !== undefined ? (
          <MetaRow icon="location-on" label="Discoveries" value={String(meta.discoveries)} />
        ) : null}
        {meta.contributions !== undefined ? (
          <MetaRow icon="forum" label="Contributions" value={String(meta.contributions)} />
        ) : null}
        {meta.bonusText ? <MetaRow icon="redeem" label="Bonus" value={meta.bonusText} /> : null}
      </View>

      <PopupCTA
        disabled={claimed}
        label={claimed ? 'Reward claimed' : 'Claim'}
        onPress={() => {
          claimSeekReward(item.id)
          onClaim?.()
        }}
      />
    </View>
  )
}
