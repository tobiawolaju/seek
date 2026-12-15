import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import * as Location from 'expo-location'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, ScrollView, Text, View, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import {
  DISCOVERY_CATEGORIES,
  DISCOVERY_CATEGORY_ORDER,
  type DiscoverableCategory,
} from '@/features/discovery/data/discoverable-items'
import { maybeDiscoverAround, useDiscoverableItems } from '@/features/discovery/data/discoverable-store'
import { CoinGeckoAttribution } from '@/features/coingecko/ui/coingecko-attribution'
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
 * Soft edge fade for the filter rail: pills dissolve at the parent
 * (420px max) boundary instead of clipping hard on wider screens.
 * `maskImage` is not in RN's ViewStyle types (web passes it through to CSS).
 */
const FILTER_EDGE_FADE_STYLE = {
  maskImage: 'linear-gradient(to right, transparent 0px, black 24px, black calc(100% - 24px), transparent 100%)',
} as unknown as ViewStyle

/**
 * GeoDrop map screen: the Leaflet map is the hero. Edge-to-edge category
 * filter pills (58px tall, white when active) float in the bottom slot
 * above the tab bar and hide while the selected-item sheet is open;
 * opening the sheet also hides the tab bar (handled by the shell).
 */
export function DropsFeatureCreate({
  onClaimSeekPoint,
  onPayNowVenue,
  onScanGeodrop,
  onSheetOpenChange,
}: {
  onClaimSeekPoint?: () => void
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
  const items = useDiscoverableItems()
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sheetSnap, setSheetSnap] = useState<'peek' | 'full' | null>(null)
  const [mapCoords, setMapCoords] = useState<{ latitude: number; longitude: number } | null>(null)
  const [selfCoords, setSelfCoords] = useState<{ latitude: number; longitude: number } | null>(null)

  // Resolve the user's own position once on mount for the pink self marker
  // (map center itself stays on the seed area until the FAB is tapped).
  useEffect(() => {
    let active = true
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
      .then((position) => {
        if (active) setSelfCoords({ latitude: position.coords.latitude, longitude: position.coords.longitude })
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])

  // Locate-me FAB: recenter the map on the user's current GPS position.
  const handleLocateMe = () => {
    void Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
      .then((position) => {
        const coords = { latitude: position.coords.latitude, longitude: position.coords.longitude }
        setMapCoords(coords)
        setSelfCoords(coords)
      })
      .catch(() => undefined)
  }

  // Circular FAB: width matches its 58px height (see button below).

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

  // CoinGecko attribution is fixed at the map's top-left (see render) —
  // no transient discovery toast needed.

  return (
    <View className="flex-1 bg-black">
      <DropsUiMap
        categoryFilter={categoryFilter}
        coords={mapCoords}
        items={items}
        onCenterChange={(center) => void maybeDiscoverAround(center.latitude, center.longitude)}
        onSelectItem={setSelectedId}
        searchQuery=""
        selectedId={selectedId}
        selfCoords={selfCoords}
      />
      {/* Fixed CoinGecko attribution, top-left of the map screen. */}
      <CoinGeckoAttribution placement="screen" size="sm" textColor="#000000" />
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
            <View style={{ maxWidth: 420, width: '100%' }}>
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
                  onPress={handleLocateMe}
                  style={{
                    alignItems: 'center',
                    backgroundColor: 'rgba(10,12,14,0.95)',
                    borderColor: 'rgba(255,255,255,0.14)',
                    borderRadius: 999,
                    borderWidth: 1,
                    height: SLOT_HEIGHT,
                    justifyContent: 'center',
                    width: SLOT_HEIGHT,
                  }}
                >
                  <MaterialIcons color="#FFFFFF" name="near-me" size={24} />
                </Pressable>
              </View>
              <ScrollView
                style={FILTER_EDGE_FADE_STYLE}
                contentContainerStyle={{
                  alignItems: 'center',
                  flexGrow: 1,
                  gap: 8,
                  height: SLOT_HEIGHT,
                  justifyContent: 'center',
                  paddingHorizontal: 12,
                }}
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
        onClaimSeekPoint={onClaimSeekPoint}
        onClose={() => setSelectedId(null)}
        onPayNowVenue={onPayNowVenue}
        onScanGeodrop={onScanGeodrop}
        onSnapChange={setSheetSnap}
        onVisibilityChange={handleSheetVisibility}
      />
    </View>
  )
}
