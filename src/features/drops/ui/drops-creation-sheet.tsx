import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import {
  DISCOVERY_CATEGORIES,
  DISCOVERY_CATEGORY_ORDER,
  type DiscoverableCategory,
} from '@/features/discovery/data/discoverable-items'
import { DISCOVERY_CATEGORY_ICONS } from '@/features/discovery/ui/discoverable-item-detail'
import { PressableScale } from '@/features/shell/ui/pressable-scale'

const CATEGORY_HINTS: Record<DiscoverableCategory, string> = {
  geodrop: 'Leave tokens at a physical location',
  'seek-points': 'Reward nearby discovery',
  note: 'Leave a message at a place',
  sponsored: 'Promote your project nearby',
  discovery: 'Share a Solana find',
  opportunity: 'Post a job, bounty or event',
}

/**
 * Creation sheet opened from the map's circular + button. Lists the
 * discoverable item categories the user can place; picking one is a dummy
 * flow for now (placement itself comes with the backend).
 */
export function DropsCreationSheet({
  onClose,
  onPick,
}: {
  onClose: () => void
  onPick: (category: DiscoverableCategory) => void
}) {
  const insets = useSafeAreaInsets()

  return (
    <View className="absolute inset-0">
      <Pressable className="absolute inset-0 bg-black/60" onPress={onClose} />
      <View
        className="absolute right-0 bottom-0 left-0 rounded-t-3xl bg-[#14171C] px-5"
        style={{ paddingBottom: insets.bottom + 20, paddingTop: 10 }}
      >
        <View className="items-center pb-2">
          <View className="h-1 w-9 rounded-full bg-white/25" />
        </View>
        <Text className="text-lg font-bold text-white">Place item</Text>
        <Text className="pb-3 text-sm text-white/50">What are you dropping nearby?</Text>
        <View className="gap-1">
          {DISCOVERY_CATEGORY_ORDER.map((category) => {
            const meta = DISCOVERY_CATEGORIES[category]
            return (
              <PressableScale key={category} onPress={() => onPick(category)}>
                <View className="flex-row items-center gap-3 rounded-2xl px-2 py-2.5">
                  <View
                    className="h-10 w-10 items-center justify-center rounded-full"
                    style={{ backgroundColor: `${meta.tint}26` }}
                  >
                    <MaterialIcons color={meta.tint} name={DISCOVERY_CATEGORY_ICONS[category]} size={20} />
                  </View>
                  <View className="flex-1">
                    <Text className="text-base font-semibold text-white">{meta.label}</Text>
                    <Text className="text-xs text-white/45">{CATEGORY_HINTS[category]}</Text>
                  </View>
                  <MaterialIcons color="rgba(255,255,255,0.35)" name="arrow-forward" size={18} />
                </View>
              </PressableScale>
            )
          })}
        </View>
      </View>
    </View>
  )
}
