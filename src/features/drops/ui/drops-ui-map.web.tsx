import { createElement, useCallback, useEffect, useMemo, useRef } from 'react'
import { View } from 'react-native'

import type { DiscoverableItem } from '@/features/discovery/data/discoverable-items'
import { createDropsMapHtml, toMapMarkers, type DropsMapCoords } from '@/features/drops/ui/drops-ui-map-html'

export type DropsUiMapProps = {
  coords: DropsMapCoords
  items: DiscoverableItem[]
  categoryFilter: string
  searchQuery: string
  selectedId: string | null
  onSelectItem: (id: string | null) => void
  /** Called when the map center settles after pan/zoom (radius auto-discovery). */
  onCenterChange?: (center: { latitude: number; longitude: number }) => void
  /** User's own GPS position for the pink self marker + its waypoint. */
  selfCoords?: { latitude: number; longitude: number } | null
}

/**
 * Web Leaflet map in an iframe. Same bridge contract as native: the page
 * postMessages selections out; filters/selection are posted in. Initial
 * filter/selection state is baked into the generated HTML.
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
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const latestRef = useRef({ categoryFilter, searchQuery, selectedId })

  useEffect(() => {
    latestRef.current = { categoryFilter, searchQuery, selectedId }
  }, [categoryFilter, searchQuery, selectedId])

  const html = useMemo(
    () =>
      createDropsMapHtml(coords, items, {
        category: categoryFilter,
        query: searchQuery,
        selectedId,
        self: selfCoords ?? null,
      }),
    // Only coords regenerate the document; later state changes go via postMessage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [coords],
  )

  const postFilter = useCallback(() => {
    iframeRef.current?.contentWindow?.postMessage(
      {
        category: latestRef.current.categoryFilter,
        query: latestRef.current.searchQuery,
        type: 'discovery-filter',
      },
      '*',
    )
  }, [])

  const postSelection = useCallback(() => {
    iframeRef.current?.contentWindow?.postMessage({ id: latestRef.current.selectedId, type: 'discovery-select' }, '*')
  }, [])

  useEffect(() => {
    const listener = (event: MessageEvent) => {
      const data = event.data as { id?: string; lat?: number; lng?: number; type?: string } | null
      if (!data) return
      if (data.type === 'select' && data.id) onSelectItem(data.id)
      if (data.type === 'background') onSelectItem(null)
      if (data.type === 'map-center' && typeof data.lat === 'number' && typeof data.lng === 'number') {
        onCenterChange?.({ latitude: data.lat, longitude: data.lng })
      }
    }
    window.addEventListener('message', listener)
    return () => window.removeEventListener('message', listener)
  }, [onCenterChange, onSelectItem])

  useEffect(() => {
    postFilter()
  }, [categoryFilter, searchQuery, postFilter])

  useEffect(() => {
    postSelection()
  }, [selectedId, postSelection])

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage({ items: toMapMarkers(items, coords), type: 'discovery-items' }, '*')
  }, [coords, items])

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { lat: selfCoords?.latitude ?? null, lng: selfCoords?.longitude ?? null, type: 'discovery-self' },
      '*',
    )
  }, [selfCoords])

  const setIframeRef = useCallback((node: HTMLIFrameElement | null) => {
    iframeRef.current = node
  }, [])

  return (
    <View style={{ flex: 1 }}>
      {/* eslint-disable-next-line react-hooks/refs -- ref callbacks run at commit time, not render */}
      {createElement('iframe', {
        ref: setIframeRef,
        srcDoc: html,
        style: { border: '0', height: '100%', width: '100%' },
        title: 'OpenStreetMap preview',
      })}
    </View>
  )
}
