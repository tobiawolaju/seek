import { Image, Text, View } from 'react-native'

import { DISCOVERY_CATEGORIES, type DiscoverableItem } from '@/features/discovery/data/discoverable-items'
import { PressableScale } from '@/features/shell/ui/pressable-scale'

/**
 * Row standard for discoverable items (GeoDrops, Seek Points, notes,
 * sponsored content, discoveries, opportunities): category-tinted icon,
 * title with meta beneath, and amount/value stacked on the right. A status
 * badge (Sponsored, Claimed, Expires…) sits above the amount when present.
 */
export function DiscoverableItemRow({ item }: { item: DiscoverableItem }) {
  const category = DISCOVERY_CATEGORIES[item.category]
  const tint = category.tint

  return (
    <PressableScale>
      <View className="flex-row items-center gap-3 rounded-2xl bg-white/[0.04] p-4">
        {item.image ? (
          <Image
            source={{ uri: item.image }}
            style={{ backgroundColor: `${tint}22`, borderRadius: 20, height: 40, width: 40 }}
          />
        ) : (
          <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: `${tint}22` }}>
            <Text
              className={item.glyph.length > 2 ? 'text-[9px] font-bold' : 'text-xs font-bold'}
              style={{ color: tint }}
            >
              {item.glyph}
            </Text>
          </View>
        )}
        <View className="flex-1">
          <Text className="text-base font-semibold text-white" numberOfLines={1}>
            {item.title}
          </Text>
          <Text className="text-xs text-white/45" numberOfLines={1}>
            {item.subtitle}
          </Text>
        </View>
        <View className="items-end gap-1">
          {item.badge ? (
            <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: `${tint}26` }}>
              <Text className="text-[10px] font-bold tracking-wide" style={{ color: tint }}>
                {item.badge.toUpperCase()}
              </Text>
            </View>
          ) : null}
          <Text className="text-sm font-medium text-white/80">{item.amountText}</Text>
          <Text className="text-base font-semibold" style={{ color: tint }}>
            {item.valueText}
          </Text>
        </View>
      </View>
    </PressableScale>
  )
}
