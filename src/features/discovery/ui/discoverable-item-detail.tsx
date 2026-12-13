import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import type { ComponentProps } from 'react'
import { Text, View } from 'react-native'

import {
  DISCOVERY_CATEGORIES,
  formatSavedAgo,
  type DiscoverableCategory,
  type DiscoverableItem,
} from '@/features/discovery/data/discoverable-items'
import { PressableScale } from '@/features/shell/ui/pressable-scale'

export const DISCOVERY_CATEGORY_ICONS: Record<DiscoverableCategory, ComponentProps<typeof MaterialIcons>['name']> = {
  geodrop: 'monetization-on',
  'seek-points': 'star',
  note: 'chat-bubble-outline',
  sponsored: 'campaign',
  discovery: 'bolt',
  opportunity: 'work-outline',
}

const MUTED = 'rgba(255,255,255,0.55)'
const FAINT = 'rgba(255,255,255,0.45)'

/** Approximate distance from the map centre, derived from the item's dummy offsets. */
function formatDistance(item: DiscoverableItem): string {
  const meters = Math.sqrt(item.latOffset ** 2 + item.lngOffset ** 2) * 111_320
  if (meters < 1000) return `${Math.round(meters)} m away`
  return `${(meters / 1000).toFixed(1)} km away`
}

function MetaRow({
  icon,
  label,
  value,
}: {
  icon: ComponentProps<typeof MaterialIcons>['name']
  label: string
  value: string
}) {
  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10, paddingVertical: 2 }}>
      <MaterialIcons color={FAINT} name={icon} size={16} />
      <Text style={{ color: FAINT, fontSize: 14 }}>{label}</Text>
      <Text style={{ color: 'rgba(255,255,255,0.88)', fontSize: 14, fontWeight: '500', marginLeft: 'auto' }}>
        {value}
      </Text>
    </View>
  )
}

function CallToAction({ item }: { item: DiscoverableItem }) {
  const tint = DISCOVERY_CATEGORIES[item.category].tint
  let label = 'View details'
  switch (item.category) {
    case 'geodrop':
      label = item.badge === 'Claimed' ? 'Claimed' : item.badge === 'Locked' ? 'Unlocks 18:00' : 'Claim drop'
      break
    case 'seek-points':
      label = 'View rewards'
      break
    case 'note':
      label = 'Reply'
      break
    case 'sponsored':
      label = 'Learn more'
      break
    case 'opportunity':
      label = item.amountText === 'Job' ? 'Apply now' : item.valueText === 'RSVP' ? 'RSVP' : 'View details'
      break
    case 'discovery':
      label = 'View details'
      break
  }
  const disabled = item.badge === 'Claimed' || item.badge === 'Locked'
  return (
    <PressableScale>
      <View
        style={{
          alignItems: 'center',
          backgroundColor: tint,
          borderRadius: 999,
          opacity: disabled ? 0.55 : 1,
          paddingVertical: 14,
        }}
      >
        <Text
          style={{
            color: item.category === 'note' ? '#FFFFFF' : '#0B0F0D',
            fontSize: 14,
            fontWeight: '700',
          }}
        >
          {label}
        </Text>
      </View>
    </PressableScale>
  )
}

/**
 * Category-adapted detail content for a selected discoverable item —
 * rendered inside the map bottom sheet. One shared layout system
 * (stat header, meta rows, single CTA) with per-category content blocks.
 * All colors/padding are explicit styles (Bookmarks-matched spacing).
 */
export function DiscoverableItemDetail({ item }: { item: DiscoverableItem }) {
  const tint = DISCOVERY_CATEGORIES[item.category].tint
  const categoryLabel = DISCOVERY_CATEGORIES[item.category].label

  return (
    <View style={{ gap: 16 }}>
      {item.category === 'geodrop' ? (
        <View style={{ gap: 4 }}>
          <View style={{ alignItems: 'baseline', flexDirection: 'row', gap: 8 }}>
            <Text style={{ color: tint, fontSize: 24, fontWeight: '700' }}>{item.amountText}</Text>
            <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 16, fontWeight: '600' }}>{item.valueText}</Text>
          </View>
          <Text style={{ color: MUTED, fontSize: 14 }}>{item.subtitle}</Text>
        </View>
      ) : null}

      {item.category === 'seek-points' ? (
        <View style={{ gap: 8 }}>
          <View style={{ alignItems: 'baseline', flexDirection: 'row', gap: 8 }}>
            <Text style={{ color: tint, fontSize: 24, fontWeight: '700' }}>{item.amountText}</Text>
            <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 14, fontWeight: '500' }}>{item.valueText}</Text>
          </View>
          {item.progress !== undefined ? (
            <View
              style={{
                backgroundColor: 'rgba(255,255,255,0.1)',
                borderRadius: 999,
                height: 6,
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  backgroundColor: tint,
                  borderRadius: 999,
                  height: '100%',
                  width: `${Math.round(item.progress * 100)}%`,
                }}
              />
            </View>
          ) : null}
          <Text style={{ color: MUTED, fontSize: 14 }}>{item.subtitle}</Text>
        </View>
      ) : null}

      {item.category === 'note' ? (
        <View style={{ gap: 8 }}>
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10 }}>
            <View
              style={{
                alignItems: 'center',
                backgroundColor: `${tint}33`,
                borderRadius: 999,
                height: 36,
                justifyContent: 'center',
                width: 36,
              }}
            >
              <Text style={{ color: tint, fontSize: 11, fontWeight: '700' }}>
                {(item.author ?? item.glyph).slice(0, 2).toUpperCase()}
              </Text>
            </View>
            <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>
              {item.author ?? 'Anonymous wallet'}
            </Text>
            {item.savedAgoHours !== undefined ? (
              <Text style={{ color: 'rgba(255,255,255,0.4)', fontSize: 12 }}>
                {`· ${formatSavedAgo(item.savedAgoHours)}`}
              </Text>
            ) : null}
          </View>
          <Text style={{ color: 'rgba(255,255,255,0.92)', fontSize: 15, lineHeight: 22 }}>{item.title}</Text>
          <Text style={{ color: FAINT, fontSize: 12 }}>{item.subtitle}</Text>
          <View style={{ flexDirection: 'row', gap: 20, paddingTop: 4 }}>
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: 6 }}>
              <MaterialIcons color={FAINT} name="chat-bubble-outline" size={15} />
              <Text style={{ color: MUTED, fontSize: 12 }}>{item.amountText}</Text>
            </View>
            {item.actionText ? (
              <View style={{ alignItems: 'center', flexDirection: 'row', gap: 6 }}>
                <MaterialIcons color={FAINT} name="thumb-up-off-alt" size={15} />
                <Text style={{ color: MUTED, fontSize: 12 }}>{item.actionText}</Text>
              </View>
            ) : null}
          </View>
        </View>
      ) : null}

      {item.category === 'sponsored' ? (
        <View style={{ gap: 4 }}>
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: 6 }}>
            <MaterialIcons color={tint} name="campaign" size={13} />
            <Text style={{ color: tint, fontSize: 11, fontWeight: '700', letterSpacing: 1.2 }}>SPONSORED</Text>
          </View>
          <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 14 }}>{item.subtitle}</Text>
          <View style={{ alignItems: 'baseline', flexDirection: 'row', gap: 8, paddingTop: 4 }}>
            <Text style={{ color: tint, fontSize: 20, fontWeight: '700' }}>{item.amountText}</Text>
            <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 14 }}>{item.valueText}</Text>
          </View>
        </View>
      ) : null}

      {item.category === 'discovery' ? (
        <View style={{ gap: 4 }}>
          <Text style={{ color: tint, fontSize: 11, fontWeight: '700', letterSpacing: 1.2 }}>
            {(item.badge ?? categoryLabel).toUpperCase()}
          </Text>
          <View style={{ alignItems: 'baseline', flexDirection: 'row', gap: 8 }}>
            <Text style={{ color: tint, fontSize: 24, fontWeight: '700' }}>{item.amountText}</Text>
            <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 16, fontWeight: '600' }}>{item.valueText}</Text>
          </View>
          <Text style={{ color: MUTED, fontSize: 14 }}>{item.subtitle}</Text>
        </View>
      ) : null}

      {item.category === 'opportunity' ? (
        <View style={{ gap: 6 }}>
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
            <Text style={{ color: tint, fontSize: 24, fontWeight: '700' }}>{item.amountText}</Text>
            <View style={{ backgroundColor: `${tint}26`, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
              <Text style={{ color: tint, fontSize: 10, fontWeight: '700', letterSpacing: 0.6 }}>
                {item.valueText.toUpperCase()}
              </Text>
            </View>
          </View>
          <Text style={{ color: MUTED, fontSize: 14 }}>{item.subtitle}</Text>
        </View>
      ) : null}

      <View style={{ borderTopColor: 'rgba(255,255,255,0.1)', borderTopWidth: 1, gap: 6, paddingTop: 12 }}>
        <MetaRow icon="location-on" label="Distance" value={formatDistance(item)} />
        <MetaRow icon="schedule" label="Status" value={item.badge ?? item.valueText} />
        <MetaRow icon="account-balance-wallet" label="Category" value={categoryLabel} />
      </View>

      <CallToAction item={item} />
    </View>
  )
}
