import { useEffect, useMemo, useRef, type ComponentRef } from 'react'
import { View } from 'react-native'
import { WebView, type WebViewMessageEvent } from 'react-native-webview'

import type { DiscoverableItem } from '@/features/discovery/data/discoverable-items'
import { createDropsMapHtml, toMapMarkers, type DropsMapCoords } from '@/features/drops/ui/drops-ui-map-html'

export type DropsUiMapProps = {
  coords: DropsMapCoords
  /** Unified discoverable items driving every marker (JSON-driven). */
  items: DiscoverableItem[]
  /** Active category filter ('all' or a DiscoverableCategory). */
  categoryFilter: string
  searchQuery: string
  /** Selected item id, or null — highlighted on the map. */
  selectedId: string | null
  /** Called with the tapped marker id, or null when the map background is tapped. */
  onSelectItem: (id: string | null) => void
  /** Called when the map center settles after pan/zoom (radius auto-discovery). */
  onCenterChange?: (center: { latitude: number; longitude: number }) => void
  /** User's own GPS position for the pink self marker + its waypoint. */
  selfCoords?: { latitude: number; longitude: number } | null
}

/**
 * Native Leaflet map in a WebView. Marker taps arrive via postMessage;
 * filter/selection state is pushed back into the page with injected JS.
 */
export function DropsUiMap({
  categoryFilter,
  coords,
  items,
  onCenterChange,
  onSelectItem,
  searchQuery,
  selectedId,
  selfCoords,
}: DropsUiMapProps) {
  const webViewRef = useRef<ComponentRef<typeof WebView>>(null)
  const latestRef = useRef({ categoryFilter, searchQuery, selectedId })

  useEffect(() => {
    latestRef.current = { categoryFilter, searchQuery, selectedId }
  }, [categoryFilter, searchQuery, selectedId])

  const applyFilter = () => {
    const { categoryFilter: category, searchQuery: query } = latestRef.current
    webViewRef.current?.injectJavaScript(
      `window.applyDiscoveryFilter && window.applyDiscoveryFilter(${JSON.stringify(category)}, ${JSON.stringify(query)}); true;`,
    )
  }

  const applySelection = () => {
    webViewRef.current?.injectJavaScript(
      `window.setDiscoverySelection && window.setDiscoverySelection(${JSON.stringify(latestRef.current.selectedId)}); true;`,
    )
  }

  useEffect(() => {
    applyFilter()
  }, [categoryFilter, searchQuery])

  useEffect(() => {
    applySelection()
  }, [selectedId])

  useEffect(() => {
    webViewRef.current?.injectJavaScript(
      `window.setDiscoveryItems && window.setDiscoveryItems(${JSON.stringify(toMapMarkers(items, coords))}); true;`,
    )
  }, [coords, items])

  useEffect(() => {
    webViewRef.current?.injectJavaScript(
      `window.setSelfPosition && window.setSelfPosition(${selfCoords?.latitude ?? 'null'}, ${selfCoords?.longitude ?? 'null'}); true;`,
    )
  }, [selfCoords])

  const html = useMemo(
    () =>
      createDropsMapHtml(coords, items, {
        category: categoryFilter,
        query: searchQuery,
        selectedId,
        self: selfCoords ?? null,
      }),
    // Only coords regenerate the document; later state changes go via injected JS.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [coords],
  )

  return (
    <View style={{ flex: 1 }}>
      <WebView
        domStorageEnabled
        javaScriptEnabled
        mixedContentMode="always"
        onLoadEnd={() => {
          applyFilter()
          applySelection()
        }}
        onMessage={(event: WebViewMessageEvent) => {
          try {
            const data = JSON.parse(event.nativeEvent.data) as {
              id?: string
              lat?: number
              lng?: number
              type?: string
            }
            if (data.type === 'select' && data.id) onSelectItem(data.id)
            if (data.type === 'background') onSelectItem(null)
            if (data.type === 'map-center' && typeof data.lat === 'number' && typeof data.lng === 'number') {
              onCenterChange?.({ latitude: data.lat, longitude: data.lng })
            }
          } catch {
            // ignore malformed bridge messages
          }
        }}
        originWhitelist={['*']}
        ref={webViewRef}
        source={{ html }}
        style={{ backgroundColor: '#0b0f0d', flex: 1 }}
      />
    </View>
  )
}
