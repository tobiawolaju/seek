import { Image, Text, View } from 'react-native'

import { formatSavedValue, type SavedAsset } from '@/features/saved/data-access/use-saved-assets'
import { PressableScale } from '@/features/shell/ui/pressable-scale'

const GREEN = '#14F195'
const RED = '#F87171'

/**
 * Shared asset row standard for Bookmarks and Wallet assets: icon, full name
 * with symbol/tag beneath, and on the right the held amount (when known)
 * stacked above the value text.
 */
export function SavedAssetRow({
  amountText,
  item,
  valueText,
}: {
  amountText?: string
  item: SavedAsset
  valueText?: string
}) {
  return (
    <PressableScale>
      <View className="flex-row items-center gap-3 rounded-2xl bg-white/[0.04] p-4">
        {item.image ? (
          <Image
            source={{ uri: item.image }}
            style={{ backgroundColor: `${item.tint}22`, borderRadius: '15%', height: 40, width: 40 }}
          />
        ) : (
          <View
            className="h-10 w-10 items-center justify-center rounded-full"
            style={{ backgroundColor: `${item.tint}22` }}
          >
            <Text className="text-xs font-bold" style={{ color: item.tint }}>
              {item.symbol.slice(0, 3)}
            </Text>
          </View>
        )}
        <View className="flex-1">
          <Text className="text-base font-semibold text-white">{item.name}</Text>
          <Text className="text-xs text-white/45">
            {item.symbol} · {item.tag}
          </Text>
        </View>
        <View className="items-end gap-1">
          {amountText ? <Text className="text-sm font-medium text-white/80">{amountText}</Text> : null}
          <Text className="text-base font-semibold" style={{ color: item.up ? GREEN : RED }}>
            {valueText ?? formatSavedValue(item)}
          </Text>
        </View>
      </View>
    </PressableScale>
  )
}
