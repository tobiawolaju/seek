import type { DiscoverableItem } from '@/features/discovery/data/discoverable-items'
import { DISCOVERY_CATEGORIES } from '@/features/discovery/data/discoverable-items'

export type DropsMapCoords = {
  latitude: number
  longitude: number
} | null

const DEFAULT_COORDS: DropsMapCoords = { latitude: 6.5244, longitude: 3.3792 }

/** Maps unified discoverable items to the marker payload the Leaflet page consumes. */
export function toMapMarkers(items: DiscoverableItem[], coords: DropsMapCoords) {
  const latitude = coords?.latitude ?? DEFAULT_COORDS!.latitude
  const longitude = coords?.longitude ?? DEFAULT_COORDS!.longitude
  return items.map((item) => ({
    amount: item.amountText,
    category: item.category,
    glyph: item.glyph,
    id: item.id,
    image: item.image,
    lat: latitude + item.latOffset,
    lng: longitude + item.lngOffset,
    subtitle: item.subtitle,
    tint: DISCOVERY_CATEGORIES[item.category].tint,
    title: item.title,
    value: item.valueText,
  }))
}

/**
 * Compact category markers (36px circles, subtle shadow) + screen-space
 * grid clustering. The map stays the visual hero: markers communicate
 * category only — all detail lives in the native bottom sheet, opened via
 * the postMessage bridge ({type:'select', id} / {type:'background'}).
 * React Native drives this page back through `applyDiscoveryFilter` /
 * `setDiscoverySelection` (injected JS on native, postMessage on web).
 * Basemap: OpenStreetMap tiles (no API key) darkened with a CSS filter.
 */
export function createDropsMapHtml(
  coords: DropsMapCoords,
  items: DiscoverableItem[],
  initialState?: { category?: string; query?: string; selectedId?: string | null },
) {
  const latitude = coords?.latitude ?? DEFAULT_COORDS!.latitude
  const longitude = coords?.longitude ?? DEFAULT_COORDS!.longitude
  const markers = toMapMarkers(items, coords)

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
    <style>
      html, body { height: 100%; margin: 0; background: #e8e8e8; }
      #map { height: 100%; width: 100%; background: #e8e8e8; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
      .leaflet-control-attribution { background: rgba(0,0,0,0.55); color: rgba(255,255,255,0.6); font-size: 9px; }
      .leaflet-control-attribution a { color: rgba(255,255,255,0.75); }
      .mk {
        align-items: center;
        border-radius: 50%;
        box-shadow: 0 4px 14px rgba(0,0,0,0.45);
        cursor: pointer;
        display: flex;
        height: 36px;
        justify-content: center;
        overflow: visible;
        position: relative;
        width: 36px;
        -webkit-tap-highlight-color: transparent;
      }
      .mk-img { border-radius: 15%; display: block; height: 36px; object-fit: cover; width: 36px; }
      .mk svg { display: block; height: 19px; width: 19px; }
      .mk-sym { color: #ffffff; font-size: 11px; font-weight: 800; letter-spacing: 0.02em; }
      .mk-badge {
        align-items: center;
        background: #9333EA;
        border-radius: 999px;
        box-shadow: 0 2px 6px rgba(0,0,0,0.4);
        color: #ffffff;
        display: flex;
        font-size: 9px;
        font-weight: 800;
        height: 17px;
        justify-content: center;
        min-width: 17px;
        padding: 0 4px;
        position: absolute;
        right: -5px;
        top: -5px;
      }
      .mk-sq { border-radius: 15%; }
      .mk-cluster {
        background: #232a33;
        border-radius: 15%;
        color: #ffffff;
        font-size: 13px;
        font-weight: 800;
        height: 42px;
        width: 42px;
      }
      .mk-token { animation: token-pulse 1.8s ease-in-out infinite; }
      @keyframes token-pulse {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.15); }
      }
      .mk-selected { box-shadow: 0 0 0 2.5px #ffffff, 0 6px 18px rgba(0,0,0,0.5); }
      .mk-selected::after {
        animation: mk-pulse 1.8s ease-out infinite;
        border: 2px solid rgba(255,255,255,0.75);
        border-radius: inherit;
        content: '';
        inset: -3px;
        opacity: 0;
        position: absolute;
      }
      @keyframes mk-pulse {
        0% { opacity: 0.9; transform: scale(0.88); }
        70% { opacity: 0; transform: scale(1.3); }
        100% { opacity: 0; transform: scale(1.3); }
      }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <script>
      var map = L.map('map', { zoomControl: false, attributionControl: true }).setView([${latitude}, ${longitude}], 16);
      map.on('moveend', function () { var c = map.getCenter(); postToParent({ type: 'map-center', lat: c.lat, lng: c.lng }); });
      // Default light OpenStreetMap tiles (no API key needed, no CSS filters).
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      var assets = ${JSON.stringify(markers)};

      var ICONS = {
        star: '<svg viewBox="0 0 24 24" fill="#ffffff"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.2 5.8 20.9l1.6-7L2 9.2l7.1-.6z"/></svg>',
        chat: '<svg viewBox="0 0 24 24"><path fill="#ffffff" fill-opacity="0.55" d="M9 2h11a2 2 0 012 2v8a2 2 0 01-2 2h-5l-3 3v-3H9a2 2 0 01-2-2V4a2 2 0 012-2z"/><path fill="#ffffff" d="M5 8h11a2 2 0 012 2v8a2 2 0 01-2 2h-5l-3 3v-3H5a2 2 0 01-2-2v-8a2 2 0 012-2z"/></svg>',
        megaphone: '<svg viewBox="0 0 24 24" fill="#ffffff"><path d="M3 10v4h4l9 4.6V5.4L7 10H3zm14.5-3.2a4.5 4.5 0 010 10.4l-1.2-1.7a2.8 2.8 0 000-7zM19.8 4a8 8 0 010 16l-1.2-1.7a6 6 0 000-12.6L19.8 4z"/></svg>',
        bolt: '<svg viewBox="0 0 24 24" fill="#ffffff"><path d="M13 2L4.5 13.5H11L9.5 22 19 10h-6.5L13 2z"/></svg>',
        briefcase: '<svg viewBox="0 0 24 24"><rect x="3" y="7.5" width="18" height="12" rx="2" fill="#ffffff"/><rect x="8.5" y="3.5" width="7" height="4.5" rx="1.2" fill="#ffffff"/><rect x="10.2" y="12.2" width="3.6" height="2.1" rx="1" fill="CASEBG"/></svg>',
        store: '<svg viewBox="0 0 24 24" fill="#ffffff"><path d="M4 4h16l-1.6 5.2a2.6 2.6 0 0 1-4.9 0 2.6 2.6 0 0 1-5 0 2.6 2.6 0 0 1-4.9 0L4 4zm1.3 7.3h13.4V20H5.3v-8.7zm3.2 2v3.5h7v-3.5h-7z"/></svg>',
      };

      function esc(text) {
        return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      }

      function postToParent(payload) {
        try {
          if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage(JSON.stringify(payload));
            return;
          }
        } catch (e) {}
        try {
          if (window.parent && window.parent !== window) {
            window.parent.postMessage(payload, '*');
          }
        } catch (e) {}
      }

      var filterCategory = ${JSON.stringify(initialState?.category ?? 'all')};
      var filterQuery = ${JSON.stringify((initialState?.query ?? '').trim().toLowerCase())};
      var selectedId = ${JSON.stringify(initialState?.selectedId ?? null)};
      var lastMarkerTapAt = 0;
      var layerGroup = null;

      function isVisible(asset) {
        if (filterCategory !== 'all' && asset.category !== filterCategory) return false;
        if (!filterQuery) return true;
        var haystack = (asset.title + ' ' + asset.subtitle + ' ' + asset.amount + ' ' + asset.category).toLowerCase();
        return haystack.indexOf(filterQuery) !== -1;
      }

      function markerInner(asset) {
        if ((asset.category === 'geodrop' || asset.category === 'discovery') && asset.image) {
          return '<img class="mk-img" src="' + esc(asset.image) + '" alt="" />';
        }
        if (asset.category === 'geodrop') {
          return '<span class="mk-sym">' + esc(asset.glyph) + '</span>';
        }
        if (asset.category === 'spend-spot') return ICONS.store;
        if (asset.category === 'seek-points') return ICONS.star;
        if (asset.category === 'note') return ICONS.chat;
        if (asset.category === 'sponsored') return ICONS.megaphone;
        if (asset.category === 'opportunity') return ICONS.briefcase.replace('CASEBG', asset.tint);
        return ICONS.bolt;
      }

      function markerBg(asset) {
        // Dark theme background for every marker except Seek Points (green);
        // chats carry the Notes purple with a dark icon.
        if (asset.category === 'note') return '#9333EA';
        if (asset.category === 'spend-spot') return '#F59E0B';
        if (asset.category === 'seek-points') return '#4BCC00';
        return '#15181D';
      }

      function renderMarkers() {
        if (layerGroup) map.removeLayer(layerGroup);
        layerGroup = L.layerGroup();
        var cell = 56;
        var grid = {};
        var order = [];
        assets.forEach(function (asset) {
          if (!isVisible(asset)) return;
          var point = map.latLngToContainerPoint([asset.lat, asset.lng]);
          var key = Math.floor(point.x / cell) + ':' + Math.floor(point.y / cell);
          if (!grid[key]) { grid[key] = []; order.push(key); }
          grid[key].push(asset);
        });
        order.forEach(function (key) {
          var group = grid[key];
          if (group.length === 1) {
            var asset = group[0];
            var selected = asset.id === selectedId;
            var badgeHtml = '';
            if (asset.category === 'note') {
              var countMatch = String(asset.amount).match(/\d+/);
              if (countMatch) badgeHtml = '<span class="mk-badge">' + countMatch[0] + '</span>';
            }
            var icon = L.divIcon({
              className: '',
              html: '<div class="mk' + (selected ? ' mk-selected' : '') + (asset.category === 'seek-points' ? ' mk-token' : ' mk-sq') + '" style="background:' + markerBg(asset) + '">' + markerInner(asset) + badgeHtml + '</div>',
              iconAnchor: [18, 18],
              iconSize: [36, 36],
            });
            var marker = L.marker([asset.lat, asset.lng], { icon: icon }).addTo(layerGroup);
            marker.on('click', function () {
              lastMarkerTapAt = Date.now();
              selectedId = asset.id;
              renderMarkers();
              postToParent({ type: 'select', id: asset.id });
            });
          } else {
            var latSum = 0, lngSum = 0;
            group.forEach(function (a) { latSum += a.lat; lngSum += a.lng; });
            var center = [latSum / group.length, lngSum / group.length];
            var clusterIcon = L.divIcon({
              className: '',
              html: '<div class="mk mk-cluster">' + group.length + '</div>',
              iconAnchor: [21, 21],
              iconSize: [42, 42],
            });
            var clusterMarker = L.marker(center, { icon: clusterIcon }).addTo(layerGroup);
            clusterMarker.on('click', function () {
              lastMarkerTapAt = Date.now();
              map.setView(center, Math.min(map.getZoom() + 2, 19), { animate: true });
            });
          }
        });
        layerGroup.addTo(map);
      }

      map.on('click', function () {
        if (Date.now() - lastMarkerTapAt < 350) return;
        if (selectedId !== null) {
          selectedId = null;
          renderMarkers();
        }
        postToParent({ type: 'background' });
      });
      map.on('moveend zoomend', renderMarkers);

      function pruneSelection() {
        if (selectedId !== null && !assets.some(function (a) { return a.id === selectedId && isVisible(a); })) {
          selectedId = null;
          postToParent({ type: 'background' });
        }
      }

      window.applyDiscoveryFilter = function (category, query) {
        filterCategory = category || 'all';
        filterQuery = (query || '').trim().toLowerCase();
        pruneSelection();
        renderMarkers();
      };

      window.setDiscoveryItems = function (nextItems) {
        assets = nextItems;
        pruneSelection();
        renderMarkers();
      };

      window.setDiscoverySelection = function (id) {
        selectedId = id;
        renderMarkers();
      };

      window.addEventListener('message', function (event) {
        var data = event.data;
        if (!data) return;
        if (data.type === 'discovery-filter') {
          window.applyDiscoveryFilter(data.category, data.query);
        } else if (data.type === 'discovery-select') {
          window.setDiscoverySelection(data.id);
        } else if (data.type === 'discovery-items') {
          window.setDiscoveryItems(data.items);
        }
      });

      map.whenReady(renderMarkers);
    </script>
  </body>
</html>`
}
