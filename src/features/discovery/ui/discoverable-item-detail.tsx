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
    <View className="flex-row items-center gap-2.5">
      <MaterialIcons color="rgba(255,255,255,0.45)" name={icon} size={16} />
      <Text className="text-sm text-white/45">{label}</Text>
      <Text className="ml-auto text-sm font-medium text-white/85">{value}</Text>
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
      <View className="items-center rounded-full py-3" style={{ backgroundColor: tint, opacity: disabled ? 0.55 : 1 }}>
        <Text className="text-sm font-bold" style={{ color: item.category === 'note' ? '#FFFFFF' : '#0B0F0D' }}>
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
 */
export function DiscoverableItemDetail({ item }: { item: DiscoverableItem }) {
  const tint = DISCOVERY_CATEGORIES[item.category].tint
  const categoryLabel = DISCOVERY_CATEGORIES[item.category].label

  return (
    <View className="gap-4">
      {item.category === 'geodrop' ? (
        <View className="gap-1">
          <View className="flex-row items-baseline gap-2">
            <Text className="text-2xl font-bold" style={{ color: tint }}>
              {item.amountText}
            </Text>
            <Text className="text-base font-semibold text-white/70">{item.valueText}</Text>
          </View>
          <Text className="text-sm text-white/55">{item.subtitle}</Text>
        </View>
      ) : null}

      {item.category === 'seek-points' ? (
        <View className="gap-2">
          <View className="flex-row items-baseline gap-2">
            <Text className="text-2xl font-bold" style={{ color: tint }}>
              {item.amountText}
            </Text>
            <Text className="text-sm font-medium text-white/60">{item.valueText}</Text>
          </View>
          {item.progress !== undefined ? (
            <View className="h-1.5 overflow-hidden rounded-full bg-white/10">
              <View
                className="h-full rounded-full"
                style={{ backgroundColor: tint, width: `${Math.round(item.progress * 100)}%` }}
              />
            </View>
          ) : null}
          <Text className="text-sm text-white/55">{item.subtitle}</Text>
        </View>
      ) : null}

      {item.category === 'note' ? (
        <View className="gap-2">
          <View className="flex-row items-center gap-2.5">
            <View className="h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: `${tint}33` }}>
              <Text className="text-[11px] font-bold" style={{ color: tint }}>
                {(item.author ?? item.glyph).slice(0, 2).toUpperCase()}
              </Text>
            </View>
            <Text className="text-sm font-bold text-white">{item.author ?? 'Anonymous wallet'}</Text>
            {item.savedAgoHours !== undefined ? (
              <Text className="text-xs text-white/40">· {formatSavedAgo(item.savedAgoHours)}</Text>
            ) : null}
          </View>
          <Text className="text-[15px] leading-6 text-white/90">{item.title}</Text>
          <Text className="text-xs text-white/45">{item.subtitle}</Text>
          <View className="flex-row items-center gap-5 pt-1">
            <View className="flex-row items-center gap-1.5">
              <MaterialIcons color="rgba(255,255,255,0.45)" name="chat-bubble-outline" size={15} />
              <Text className="text-xs text-white/55">{item.amountText}</Text>
            </View>
            {item.actionText ? (
              <View className="flex-row items-center gap-1.5">
                <MaterialIcons color="rgba(255,255,255,0.45)" name="thumb-up-off-alt" size={15} />
                <Text className="text-xs text-white/55">{item.actionText}</Text>
              </View>
            ) : null}
          </View>
        </View>
      ) : null}

      {item.category === 'sponsored' ? (
        <View className="gap-1">
          <View className="flex-row items-center gap-1.5">
            <MaterialIcons color={tint} name="campaign" size={13} />
            <Text className="text-[11px] font-bold tracking-widest uppercase" style={{ color: tint }}>
              Sponsored
            </Text>
          </View>
          <Text className="text-sm text-white/60">{item.subtitle}</Text>
          <View className="flex-row items-baseline gap-2 pt-1">
            <Text className="text-xl font-bold" style={{ color: tint }}>
              {item.amountText}
            </Text>
            <Text className="text-sm text-white/60">{item.valueText}</Text>
          </View>
        </View>
      ) : null}

      {item.category === 'discovery' ? (
        <View className="gap-1">
          <Text className="text-[11px] font-bold tracking-widest uppercase" style={{ color: tint }}>
            {item.badge ?? categoryLabel}
          </Text>
          <View className="flex-row items-baseline gap-2">
            <Text className="text-2xl font-bold" style={{ color: tint }}>
              {item.amountText}
            </Text>
            <Text className="text-base font-semibold text-white/70">{item.valueText}</Text>
          </View>
          <Text className="text-sm text-white/55">{item.subtitle}</Text>
        </View>
      ) : null}

      {item.category === 'opportunity' ? (
        <View className="gap-1.5">
          <View className="flex-row items-baseline gap-2">
            <Text className="text-2xl font-bold" style={{ color: tint }}>
              {item.amountText}
            </Text>
            <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: `${tint}26` }}>
              <Text className="text-[10px] font-bold tracking-wide" style={{ color: tint }}>
                {item.valueText.toUpperCase()}
              </Text>
            </View>
          </View>
          <Text className="text-sm text-white/55">{item.subtitle}</Text>
        </View>
      ) : null}

      <View className="gap-2.5 border-t border-white/10 pt-3">
        <MetaRow icon="location-on" label="Distance" value={formatDistance(item)} />
        <MetaRow icon="schedule" label="Status" value={item.badge ?? item.valueText} />
        <MetaRow icon="account-balance-wallet" label="Category" value={categoryLabel} />
      </View>

      <CallToAction item={item} />
    </View>
  )
}
