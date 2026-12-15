import { useEffect, useMemo, useState } from 'react'
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import {
  DISCOVERY_CATEGORIES,
  DISCOVERY_CATEGORY_ORDER,
  type DiscoverableCategory,
} from '@/features/discovery/data/discoverable-items'
import {
  addItem,
  maybeDiscoverAround,
  useDiscoverableItems,
  useDiscoveryNotice,
} from '@/features/discovery/data/discoverable-store'
import { HomeUiHeader } from '@/features/home/ui/home-ui-header'
import { DropsUiMap } from '@/features/drops/ui/drops-ui-map'
import { DropsSelectedSheet } from '@/features/drops/ui/drops-selected-sheet'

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
 * GeoDrop map screen: the Leaflet map is the hero. Edge-to-edge category
 * filter pills (58px tall, white when active) float in the bottom slot
 * above the tab bar and hide while the selected-item sheet is open;
 * opening the sheet also hides the tab bar (handled by the shell).
 */
export function DropsFeatureCreate({
  onPayNowVenue,
  onScanGeodrop,
  onSheetOpenChange,
}: {
  onPayNowVenue?: (input: {
    mintAddress?: string | null
    recipientWallet: string
    tokenTicker: string
    venueTitle?: string
  }) => void
  onScanGeodrop?: (id: string) => void
  onSheetOpenChange?: (open: boolean) => void
}) {
  const insets = useSafeAreaInsets()
  const { width: windowWidth } = useWindowDimensions()
  const items = useDiscoverableItems()
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sheetSnap, setSheetSnap] = useState<'peek' | 'full' | null>(null)
  // "Leave a message": create a fresh note chat and open it directly so
  // the user types the first message in the chat popup (no picker popup).
  const handleLeaveMessage = () => {
    const newNoteId = addItem('note')
    setSelectedId(newNoteId)
  }

  // Tab bar is capped at 420px wide; the Add item button is half its width.
  const addItemWidth = Math.min(windowWidth, 420) * 0.5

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

  const selectedItem = selectedId ? (items.find((item) => item.id === selectedId) ?? null) : null

  const handleSheetVisibility = (open: boolean) => {
    setSheetOpen(open)
  }

  // Either popup (detail or Add item) hides the tab bar in the shell.
  useEffect(() => {
    onSheetOpenChange?.(sheetOpen)
  }, [onSheetOpenChange, sheetOpen])

  // Auto-discovery toast: shown briefly when the proxy generates new pins.
  const discoveryNotice = useDiscoveryNotice()
  const [noticeVisible, setNoticeVisible] = useState(false)
  useEffect(() => {
    if (!discoveryNotice) return
    const show = setTimeout(() => setNoticeVisible(true), 0)
    const hide = setTimeout(() => setNoticeVisible(false), 4000)
    return () => {
      clearTimeout(show)
      clearTimeout(hide)
    }
  }, [discoveryNotice])

  return (
    <View className="flex-1 bg-black">
      <DropsUiMap
        categoryFilter={categoryFilter}
        coords={null}
        items={items}
        onCenterChange={(center) => void maybeDiscoverAround(center.latitude, center.longitude)}
        onSelectItem={setSelectedId}
        searchQuery=""
        selectedId={selectedId}
      />
      {noticeVisible && discoveryNotice ? (
        <View
          pointerEvents="none"
          style={{
            alignItems: 'center',
            left: 0,
            position: 'absolute',
            right: 0,
            top: insets.top + 64,
          }}
        >
          <View
            style={{
              backgroundColor: 'rgba(10,12,14,0.92)',
              borderRadius: 999,
              paddingHorizontal: 14,
              paddingVertical: 8,
            }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '600' }}>{discoveryNotice.message}</Text>
          </View>
        </View>
      ) : null}
      {/* Gradient header shell — shown while a popup is open or partially open. */}
      {sheetSnap === 'peek' ? <HomeUiHeader floating textColor="#000000" title="" /> : null}

      {!sheetOpen ? (
        <>
          {/* Category filters in the floating bottom slot. */}
          <View
            className="absolute"
            pointerEvents="box-none"
            style={{ alignItems: 'center', bottom: insets.bottom + SLOT_BOTTOM_OFFSET, left: 0, right: 0 }}
          >
            <View style={{ maxWidth: 560, width: '100%' }}>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'flex-end',
                  marginBottom: 8,
                  paddingHorizontal: 12,
                  width: '100%',
                }}
              >
                <Pressable
                  onPress={handleLeaveMessage}
                  style={{
                    alignItems: 'center',
                    backgroundColor: 'rgba(10,12,14,0.95)',
                    borderColor: 'rgba(255,255,255,0.14)',
                    borderRadius: 999,
                    borderWidth: 1,
                    height: SLOT_HEIGHT,
                    justifyContent: 'center',
                    width: addItemWidth,
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '600' }}>Leave a message</Text>
                </Pressable>
              </View>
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
                        backgroundColor: selected ? '#9945FF' : 'rgba(10,12,14,0.95)',
                        borderColor: 'rgba(255,255,255,0.14)',
                        borderRadius: 999,
                        borderWidth: selected ? 0 : 1,
                        height: SLOT_HEIGHT,
                        justifyContent: 'center',
                        minWidth: 92,
                        paddingHorizontal: 18,
                      }}
                    >
                      <Text
                        style={{
                          color: selected ? '#FFFFFF' : 'rgba(255,255,255,0.88)',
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
          </View>
        </>
      ) : null}

      <DropsSelectedSheet
        item={selectedItem}
        onClose={() => setSelectedId(null)}
        onPayNowVenue={onPayNowVenue}
        onScanGeodrop={onScanGeodrop}
        onSnapChange={setSheetSnap}
        onVisibilityChange={handleSheetVisibility}
      />
    </View>
  )
}
