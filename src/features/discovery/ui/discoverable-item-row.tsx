import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Image, Text, View } from 'react-native'

import {
  DISCOVERY_CATEGORIES,
  formatSavedAgo,
  truncateWallet,
  type DiscoverableItem,
} from '@/features/discovery/data/discoverable-items'
import { ItemTokenIntel } from '@/features/discovery/ui/popups/token-intel-block'
import { PressableScale } from '@/features/shell/ui/pressable-scale'

const ACTION_ICON_COLOR = 'rgba(255,255,255,0.7)'

function savedAgoSuffix(item: DiscoverableItem): string {
  return item.savedAgoHours !== undefined ? ` · ${formatSavedAgo(item.savedAgoHours)}` : ''
}

/** Coin/glyph avatar — only token-flavoured items (GeoDrops, token discoveries) get an icon. */
function ItemAvatar({ item }: { item: DiscoverableItem }) {
  const tint = DISCOVERY_CATEGORIES[item.category].tint
  // Seek Points mirror the map marker: white star on green.
  if (item.category === 'seek-points') {
    return (
      <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: '#4BCC00' }}>
        <MaterialIcons color="#FFFFFF" name="star" size={22} />
      </View>
    )
  }
  if (item.image) {
    return (
      <Image
        source={{ uri: item.image }}
        style={{ backgroundColor: `${tint}22`, borderRadius: '15%', height: 40, width: 40 }}
      />
    )
  }
  return (
    <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: `${tint}22` }}>
      <Text className={item.glyph.length > 2 ? 'text-[9px] font-bold' : 'text-xs font-bold'} style={{ color: tint }}>
        {item.glyph}
      </Text>
    </View>
  )
}

function BadgeChip({ item }: { item: DiscoverableItem }) {
  if (!item.badge) return null
  const tint = DISCOVERY_CATEGORIES[item.category].tint
  return (
    <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: `${tint}26` }}>
      <Text className="text-[10px] font-bold tracking-wide" style={{ color: tint }}>
        {item.badge.toUpperCase()}
      </Text>
    </View>
  )
}

/** Token row: coin icon, amount + USD value — GeoDrops and token discoveries. */
function TokenRow({ item }: { item: DiscoverableItem }) {
  const tint = DISCOVERY_CATEGORIES[item.category].tint
  return (
    <View className="flex-row items-center gap-3">
      <ItemAvatar item={item} />
      <View className="flex-1">
        <Text className="text-base font-semibold text-white" numberOfLines={1}>
          {item.title}
        </Text>
        <Text className="text-xs text-white/45" numberOfLines={1}>
          {`${item.subtitle}${savedAgoSuffix(item)}`}
        </Text>
      </View>
      <View className="items-end gap-1">
        <BadgeChip item={item} />
        <Text className="text-sm font-medium text-white/80">{item.amountText}</Text>
        <Text className="text-base font-semibold" style={{ color: tint }}>
          {item.valueText}
        </Text>
      </View>
    </View>
  )
}

/** News row: kicker + headline, no icon — facts and on-chain activity. */
function NewsRow({ item }: { item: DiscoverableItem }) {
  const tint = DISCOVERY_CATEGORIES[item.category].tint
  return (
    <View className="flex-row items-start gap-3">
      <View className="flex-1 gap-1">
        <Text className="text-[11px] font-bold tracking-widest uppercase" style={{ color: tint }}>
          {item.badge ?? DISCOVERY_CATEGORIES[item.category].label}
        </Text>
        <Text className="text-base leading-5 font-semibold text-white">{item.title}</Text>
        <Text className="text-xs text-white/45">{`${item.subtitle}${savedAgoSuffix(item)}`}</Text>
      </View>
      <View className="items-end gap-1">
        <Text className="text-base font-bold whitespace-nowrap" style={{ color: tint }}>
          {item.amountText}
        </Text>
        <Text className="text-xs text-white/50">{item.valueText}</Text>
      </View>
    </View>
  )
}

/** Tweet-style note: wallet author header, body text, action counts, expiry. */
function TweetRow({ item }: { item: DiscoverableItem }) {
  const meta = item.category === 'note' ? item.metadata : null
  const headerTime = item.savedAgoHours !== undefined ? formatSavedAgo(item.savedAgoHours) : item.valueText
  return (
    <View className="flex-1 gap-1">
      <View className="flex-row items-baseline gap-1.5">
        <Text className="text-sm font-bold" style={{ color: '#9333EA' }}>
          {meta ? truncateWallet(meta.authorWallet) : 'Anonymous wallet'}
        </Text>
        <Text className="text-xs" style={{ color: '#A855F7' }}>
          · {headerTime}
        </Text>
      </View>
      <Text className="text-[15px] leading-5" style={{ color: '#C084FC' }}>
        {item.title}
      </Text>
      <Text className="text-xs text-white/70">{item.subtitle}</Text>
      <View className="flex-row items-center gap-5 pt-1.5">
        <View className="flex-row items-center gap-1.5">
          <MaterialIcons color={ACTION_ICON_COLOR} name="forum" size={14} />
          <Text className="text-xs text-white/70">{item.amountText}</Text>
        </View>
        {meta ? (
          <View className="flex-row items-center gap-1.5">
            <MaterialIcons color={ACTION_ICON_COLOR} name="thumb-up" size={14} />
            <Text className="text-xs text-white/70">{meta.upvotes}</Text>
          </View>
        ) : null}
        {meta ? (
          <View className="flex-row items-center gap-1.5">
            <MaterialIcons color={ACTION_ICON_COLOR} name="thumb-down" size={14} />
            <Text className="text-xs text-white/70">{meta.downvotes}</Text>
          </View>
        ) : null}
        <Text className="ml-auto text-xs" style={{ color: '#A855F7' }}>
          {item.valueText}
        </Text>
      </View>
    </View>
  )
}

/** Seek Points row: big points figure with level progress. */
function PointsRow({ item }: { item: DiscoverableItem }) {
  const tint = DISCOVERY_CATEGORIES[item.category].tint
  const progress = item.category === 'seek-points' ? item.metadata.progress : undefined
  return (
    <View className="flex-row items-center gap-3">
      <ItemAvatar item={item} />
      <View className="flex-1 gap-1.5">
        <View>
          <Text className="text-base font-semibold text-white" numberOfLines={1}>
            {item.title}
          </Text>
          <Text className="text-xs text-white/45" numberOfLines={1}>
            {`${item.subtitle}${savedAgoSuffix(item)}`}
          </Text>
        </View>
        {progress !== undefined ? (
          <View className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <View
              className="h-full rounded-full"
              style={{ backgroundColor: tint, width: `${Math.round(progress * 100)}%` }}
            />
          </View>
        ) : null}
      </View>
      <View className="items-end gap-1">
        <Text className="text-lg font-bold" style={{ color: tint }}>
          {item.amountText}
        </Text>
        <Text className="text-xs text-white/50">{item.valueText}</Text>
      </View>
    </View>
  )
}

/** Ad unit: promoted label header, offer body, CTA chip. */
function SponsoredRow({ item }: { item: DiscoverableItem }) {
  const tint = DISCOVERY_CATEGORIES[item.category].tint
  const ago = item.savedAgoHours !== undefined ? formatSavedAgo(item.savedAgoHours) : undefined
  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-1.5">
        <MaterialIcons color={tint} name="campaign" size={13} />
        <Text className="text-[11px] font-bold tracking-widest uppercase" style={{ color: tint }}>
          Sponsored
        </Text>
        {ago ? <Text className="text-xs text-white/35">· {ago}</Text> : null}
      </View>
      <View>
        <Text className="text-base font-semibold text-white">{item.title}</Text>
        <Text className="text-xs text-white/45">{item.subtitle}</Text>
      </View>
      <View className="flex-row items-center justify-between pt-1">
        <Text className="text-sm text-white/60">{item.valueText}</Text>
        <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: `${tint}26` }}>
          <Text className="text-xs font-bold" style={{ color: tint }}>
            {item.amountText}
          </Text>
        </View>
      </View>
    </View>
  )
}

/** Job/opportunity card: title, meta, status chips, prominent reward. */
function OpportunityRow({ item }: { item: DiscoverableItem }) {
  const tint = DISCOVERY_CATEGORIES[item.category].tint
  return (
    <View className="flex-row items-start gap-3">
      <View className="flex-1 gap-1.5">
        <Text className="text-base font-semibold text-white">{item.title}</Text>
        <Text className="text-xs text-white/45">{`${item.subtitle}${savedAgoSuffix(item)}`}</Text>
        <View className="flex-row flex-wrap gap-1.5 pt-0.5">
          <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: `${tint}26` }}>
            <Text className="text-[10px] font-bold tracking-wide" style={{ color: tint }}>
              {item.valueText.toUpperCase()}
            </Text>
          </View>
          <BadgeChip item={item} />
        </View>
      </View>
      <Text className="text-base font-bold whitespace-nowrap" style={{ color: tint }}>
        {item.amountText}
      </Text>
    </View>
  )
}

/** Spend spot: venue/building row with accepted token + live intel. */
function SpendSpotRow({ item }: { item: DiscoverableItem }) {
  const tint = DISCOVERY_CATEGORIES[item.category].tint
  return (
    <View className="flex-row items-center gap-3">
      <ItemAvatar item={item} />
      <View className="flex-1 gap-1">
        <View className="flex-row items-baseline gap-2">
          <Text className="text-base font-semibold text-white" numberOfLines={1} style={{ flexShrink: 1 }}>
            {item.tokenIntel?.buildingName ?? item.title}
          </Text>
          <Text className="text-xs font-bold" style={{ color: tint }}>
            {item.amountText}
          </Text>
        </View>
        <Text className="text-xs text-white/45" numberOfLines={1}>
          {`${item.subtitle}${savedAgoSuffix(item)}`}
        </Text>
        <ItemTokenIntel compact item={item} />
      </View>
    </View>
  )
}

/**
 * Heterogeneous row per discoverable category: tokens keep the coin-icon
 * row standard, notes render as tweets, Seek Points show progress,
 * sponsored content reads as an ad unit, discoveries as news, and
 * opportunities as job cards.
 */
export function DiscoverableItemRow({ item, onPress }: { item: DiscoverableItem; onPress?: () => void }) {
  let content: React.ReactNode
  switch (item.category) {
    case 'spend-spot':
      content = <SpendSpotRow item={item} />
      break
    case 'geodrop':
      content = <TokenRow item={item} />
      break
    case 'note':
      content = <TweetRow item={item} />
      break
    case 'seek-points':
      content = <PointsRow item={item} />
      break
    case 'sponsored':
      content = <SponsoredRow item={item} />
      break
    case 'opportunity':
      content = <OpportunityRow item={item} />
      break
    case 'discovery':
      content = item.image ? <TokenRow item={item} /> : <NewsRow item={item} />
      break
  }

  return (
    <PressableScale onPress={onPress}>
      <View
        className="rounded-2xl p-4"
        style={{
          backgroundColor: item.category === 'note' ? 'rgba(147,51,234,0.16)' : 'rgba(255,255,255,0.04)',
        }}
      >
        {content}
      </View>
    </PressableScale>
  )
}
