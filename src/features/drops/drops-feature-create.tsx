import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useMemo, useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import {
  DISCOVERABLE_ITEMS,
  DISCOVERY_CATEGORIES,
  DISCOVERY_CATEGORY_ORDER,
  type DiscoverableCategory,
} from '@/features/discovery/data/discoverable-items'
import { DropsCreationSheet } from '@/features/drops/ui/drops-creation-sheet'
import { DropsUiMap } from '@/features/drops/ui/drops-ui-map'
import { DropsSelectedSheet } from '@/features/drops/ui/drops-selected-sheet'
import { PressableScale } from '@/features/shell/ui/pressable-scale'

type CategoryFilter = DiscoverableCategory | 'all'

const ALL_FILTER: { key: CategoryFilter; label: string; tint: string } = {
  key: 'all',
  label: 'All',
  tint: '#FFFFFF',
}

/** Same floating slot + height as the Bookmarks "Create group" button. */
const SLOT_BOTTOM_OFFSET = 82
const SLOT_HEIGHT = 58
const FAB_SIZE = 58

/**
 * GeoDrop map screen: the Leaflet map is the hero. Category filters float
 * in the bottom action slot (same position/height as Bookmarks' Create
 * group button) with the circular + create button beside them; tapping a
 * marker opens the selected-item bottom sheet (which hides the filters
 * and the tab bar while open).
 */
export function DropsFeatureCreate({ onSheetOpenChange }: { onSheetOpenChange?: (open: boolean) => void }) {
  const insets = useSafeAreaInsets()
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [creationOpen, setCreationOpen] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)

  const filters = useMemo(
    () => [
      ALL_FILTER,
      ...DISCOVERY_CATEGORY_ORDER.map((key) => ({
        key: key as CategoryFilter,
        label: DISCOVERY_CATEGORIES[key].label,
        tint: DISCOVERY_CATEGORIES[key].tint,
      })),
    ],
    [],
  )

  const selectedItem = selectedId ? (DISCOVERABLE_ITEMS.find((item) => item.id === selectedId) ?? null) : null

  const handleSheetVisibility = (open: boolean) => {
    setSheetOpen(open)
    onSheetOpenChange?.(open)
  }

  return (
    <View className="flex-1 bg-black">
      <DropsUiMap
        categoryFilter={categoryFilter}
        coords={null}
        onSelectItem={setSelectedId}
        searchQuery=""
        selectedId={selectedId}
      />

      {/* Category filters in the floating bottom slot (hidden while a sheet is open). */}
      {!sheetOpen ? (
        <View
          className="absolute"
          pointerEvents="box-none"
          style={{ bottom: insets.bottom + SLOT_BOTTOM_OFFSET, left: 12, right: 12 + FAB_SIZE + 12 }}
        >
          <ScrollView
            contentContainerStyle={{ alignItems: 'center', gap: 8, height: SLOT_HEIGHT }}
            horizontal
            showsHorizontalScrollIndicator={false}
          >
            {filters.map((filter) => {
              const selected = filter.key === categoryFilter
              return (
                <Pressable
                  key={filter.key}
                  onPress={() => setCategoryFilter(filter.key)}
                  style={{
                    alignItems: 'center',
                    backgroundColor: selected ? filter.tint : 'rgba(10,12,14,0.78)',
                    borderColor: 'rgba(255,255,255,0.14)',
                    borderRadius: 999,
                    borderWidth: selected ? 0 : 1,
                    flexDirection: 'row',
                    gap: 6,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                  }}
                >
                  <View
                    style={{
                      backgroundColor: selected ? '#0B0F0D' : filter.tint,
                      borderRadius: 999,
                      height: 7,
                      width: 7,
                    }}
                  />
                  <Text
                    style={{
                      color: selected ? '#0B0F0D' : 'rgba(255,255,255,0.85)',
                      fontSize: 13,
                      fontWeight: '600',
                    }}
                  >
                    {filter.label}
                  </Text>
                </Pressable>
              )
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* Circular add-item action, aligned with the filter slot. */}
      <View className="absolute" style={{ bottom: insets.bottom + SLOT_BOTTOM_OFFSET, right: 12 }}>
        <PressableScale onPress={() => setCreationOpen(true)} style={{ borderRadius: 999 }}>
          <View
            className="items-center justify-center rounded-full bg-[#AB9FFF]"
            style={{
              elevation: 8,
              height: FAB_SIZE,
              shadowColor: '#000000',
              shadowOffset: { height: 4, width: 0 },
              shadowOpacity: 0.45,
              shadowRadius: 10,
              width: FAB_SIZE,
            }}
          >
            <MaterialIcons color="#0B0F0D" name="add" size={28} />
          </View>
        </PressableScale>
      </View>

      <DropsSelectedSheet
        item={selectedItem}
        onClose={() => setSelectedId(null)}
        onVisibilityChange={handleSheetVisibility}
      />

      {creationOpen ? (
        <DropsCreationSheet onClose={() => setCreationOpen(false)} onPick={() => setCreationOpen(false)} />
      ) : null}
    </View>
  )
}
