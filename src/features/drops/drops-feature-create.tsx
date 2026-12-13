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
import { ShellUiActionButton } from '@/features/shell/ui/shell-ui-action-button'

type CategoryFilter = DiscoverableCategory | 'all'

const ALL_FILTER: { key: CategoryFilter; label: string } = {
  key: 'all',
  label: 'All',
}

/** Same floating slot as the Bookmarks "Create group" button. */
const SLOT_BOTTOM_OFFSET = 82
/** Same height as the Create group button (ShellUiActionButton minHeight). */
const SLOT_HEIGHT = 58

/**
 * GeoDrop map screen: the Leaflet map is the hero. Stacked above the tab
 * bar sit the full-width Add item button (styled like Bookmarks' Create
 * group button, in the floating bottom slot) and — above it — the
 * edge-to-edge category filter pills (58px tall, white when active). Both
 * hide while the selected-item sheet is open; opening the sheet also
 * hides the tab bar (handled by the shell).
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

      {!sheetOpen ? (
        <>
          {/* Category filters stacked above the Add item button. */}
          <View
            className="absolute"
            pointerEvents="box-none"
            style={{
              bottom: insets.bottom + SLOT_BOTTOM_OFFSET + SLOT_HEIGHT + 12,
              left: 0,
              right: 0,
            }}
          >
            <ScrollView
              contentContainerStyle={{ alignItems: 'center', gap: 8, height: SLOT_HEIGHT, paddingHorizontal: 12 }}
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
                      backgroundColor: selected ? '#FFFFFF' : 'rgba(10,12,14,0.78)',
                      borderColor: 'rgba(255,255,255,0.14)',
                      borderRadius: 999,
                      borderWidth: selected ? 0 : 1,
                      height: SLOT_HEIGHT,
                      justifyContent: 'center',
                      paddingHorizontal: 18,
                    }}
                  >
                    <Text
                      style={{
                        color: selected ? '#0B0F0D' : 'rgba(255,255,255,0.88)',
                        fontSize: 15,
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

          {/* Add item — Create-group-styled button in the floating bottom slot. */}
          <View
            className="absolute"
            pointerEvents="box-none"
            style={{ bottom: insets.bottom + SLOT_BOTTOM_OFFSET, left: 12, right: 12 }}
          >
            <ShellUiActionButton backgroundColor="#FFFFFF" onPress={() => setCreationOpen(true)} textColor="#000000">
              Add item
            </ShellUiActionButton>
          </View>
        </>
      ) : null}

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
