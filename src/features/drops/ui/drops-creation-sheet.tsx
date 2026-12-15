import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { DISCOVERY_CATEGORIES, type DiscoverableCategory } from '@/features/discovery/data/discoverable-items'
import { DISCOVERY_CATEGORY_ICONS } from '@/features/discovery/ui/discoverable-item-detail'
import { PressableScale } from '@/features/shell/ui/pressable-scale'

const CATEGORY_HINTS: Record<DiscoverableCategory, string> = {
  'spend-spot': 'Verified venues only',
  geodrop: 'Leave tokens at a physical location',
  'seek-points': 'Reward nearby discovery',
  note: 'Leave a message at a place',
  sponsored: 'Promote your project nearby',
  discovery: 'Share a Solana find',
  opportunity: 'Post a job, bounty or event',
}

/**
 * Pivot rule: notes are the ONLY user-created map content. Spend spots
 * come from verified venues (seed/Firebase) and GeoDrops are placed via
 * the AR "Drop Token Here" flow, so the sheet offers just one choice.
 */
const CREATABLE_CATEGORIES: DiscoverableCategory[] = ['note']

/**
 * Creation sheet opened from the map's Add item button. Lists the
 * discoverable item categories the user can place, styled like Bookmarks
 * rows (16px card padding, 20px screen padding). Picking one is a dummy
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
    <View style={{ bottom: 0, left: 0, position: 'absolute', right: 0, top: 0, zIndex: 60 }}>
      <Pressable
        onPress={onClose}
        style={{ backgroundColor: 'rgba(0,0,0,0.6)', bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 }}
      />
      <View
        style={{
          backgroundColor: '#14171C',
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          bottom: 0,
          left: 0,
          paddingBottom: insets.bottom + 20,
          paddingHorizontal: 20,
          paddingTop: 10,
          position: 'absolute',
          right: 0,
        }}
      >
        <View style={{ alignItems: 'center', paddingBottom: 10 }}>
          <View style={{ backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 999, height: 4, width: 36 }} />
        </View>
        <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '700' }}>Add item</Text>
        <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 14, paddingBottom: 12 }}>
          Notes are the only thing you can post — spend spots and drops come from verified creators.
        </Text>
        <View style={{ gap: 12 }}>
          {CREATABLE_CATEGORIES.map((category) => {
            const meta = DISCOVERY_CATEGORIES[category]
            return (
              <PressableScale key={category} onPress={() => onPick(category)}>
                <View
                  style={{
                    alignItems: 'center',
                    backgroundColor: 'rgba(255,255,255,0.04)',
                    borderRadius: 16,
                    flexDirection: 'row',
                    gap: 12,
                    padding: 16,
                  }}
                >
                  <View
                    style={{
                      alignItems: 'center',
                      backgroundColor: `${meta.tint}26`,
                      borderRadius: 999,
                      height: 40,
                      justifyContent: 'center',
                      width: 40,
                    }}
                  >
                    <MaterialIcons color={meta.tint} name={DISCOVERY_CATEGORY_ICONS[category]} size={20} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '600' }}>{meta.label}</Text>
                    <Text style={{ color: 'rgba(255,255,255,0.45)', fontSize: 12 }}>{CATEGORY_HINTS[category]}</Text>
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
