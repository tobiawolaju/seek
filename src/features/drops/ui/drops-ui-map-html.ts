import { DISCOVERABLE_ITEMS, DISCOVERY_CATEGORIES } from '@/features/discovery/data/discoverable-items'

export type DropsMapCoords = {
  latitude: number
  longitude: number
} | null

const DEFAULT_COORDS: DropsMapCoords = { latitude: 6.5244, longitude: 3.3792 }

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

export function createDropsMapHtml(coords: DropsMapCoords) {
  const latitude = coords?.latitude ?? DEFAULT_COORDS!.latitude
  const longitude = coords?.longitude ?? DEFAULT_COORDS!.longitude
  const markers = DISCOVERABLE_ITEMS.map((item) => ({
    amount: item.amountText,
    badge: item.badge,
    bubble: item.category === 'note',
    categoryLabel: DISCOVERY_CATEGORIES[item.category].label,
    glyph: item.glyph,
    image: item.image,
    lat: latitude + item.latOffset,
    lng: longitude + item.lngOffset,
    subtitle: item.subtitle,
    tint: DISCOVERY_CATEGORIES[item.category].tint,
    title: item.title,
    value: item.valueText,
  }))
  const legend = Object.values(DISCOVERY_CATEGORIES)
    .map(
      (category) =>
        `<span class="legend-item"><span class="legend-dot" style="background:${category.tint}"></span>${escapeHtml(category.label)}</span>`,
    )
    .join('')

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
    <style>
      html, body { height: 100%; margin: 0; background: #0b0f0d; }
      #map { height: 100%; width: 100%; background: #0b0f0d; }
      .leaflet-control-attribution { background: rgba(0,0,0,0.55); color: rgba(255,255,255,0.6); font-size: 9px; }
      .leaflet-control-attribution a { color: rgba(255,255,255,0.75); }
      .asset-marker { align-items: center; cursor: pointer; display: flex; gap: 8px; transform-origin: 20px 50%; will-change: transform; -webkit-tap-highlight-color: transparent; }
      .asset-logo {
        background: #000000;
        border-radius: 50%;
        flex: 0 0 40px;
        height: 40px;
        object-fit: cover;
        width: 40px;
      }
      .asset-glyph {
        align-items: center;
        border-radius: 50%;
        border-style: solid;
        border-width: 2px;
        display: flex;
        flex: 0 0 40px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 11px;
        font-weight: 700;
        height: 40px;
        justify-content: center;
        width: 40px;
      }
      .asset-bubble { border-radius: 12px; position: relative; }
      .asset-bubble::after {
        background: var(--bubble-bg);
        border-bottom: 2px solid var(--bubble-line);
        border-right: 2px solid var(--bubble-line);
        content: '';
        height: 9px;
        left: 11px;
        position: absolute;
        top: calc(100% - 6px);
        transform: rotate(45deg);
        width: 9px;
      }
      .asset-text {
        background: rgba(0,0,0,0.85);
        border-radius: 15%;
        display: flex;
        flex: 0 0 auto;
        flex-direction: column;
        padding: 4px 8px;
      }
      .asset-amount {
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 10px;
        font-weight: 700;
        line-height: 1.15;
        white-space: nowrap;
      }
      .asset-price {
        color: rgba(255,255,255,0.7);
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 8.5px;
        line-height: 1.2;
        white-space: nowrap;
      }
      .asset-popup { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; min-width: 170px; }
      .asset-popup-title { color: #111111; font-size: 13px; font-weight: 700; line-height: 1.3; }
      .asset-popup-subtitle { color: rgba(0,0,0,0.55); font-size: 11px; line-height: 1.35; margin-top: 2px; }
      .asset-popup-meta { font-size: 11px; font-weight: 700; margin-top: 6px; }
      .asset-popup-badge { border-radius: 999px; display: inline-block; font-size: 9px; font-weight: 700; letter-spacing: 0.06em; margin-top: 6px; padding: 2px 7px; text-transform: uppercase; }
      .map-legend {
        background: rgba(0,0,0,0.72);
        border-radius: 12px;
        bottom: 30px;
        display: flex;
        flex-direction: column;
        gap: 5px;
        left: 10px;
        padding: 9px 11px;
        pointer-events: none;
        position: fixed;
        z-index: 1000;
      }
      .legend-item { align-items: center; color: rgba(255,255,255,0.85); display: flex; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 10px; font-weight: 600; gap: 7px; }
      .legend-dot { border-radius: 50%; flex: 0 0 8px; height: 8px; width: 8px; }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <div class="map-legend">${legend}</div>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <script>
      const map = L.map('map', { zoomControl: false, attributionControl: true }).setView([${latitude}, ${longitude}], 16);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);

      const assets = ${JSON.stringify(markers)};

      function esc(text) {
        return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      }

      assets.forEach(function (asset) {
        const avatar = asset.image
          ? '<img class="asset-logo" src="' + esc(asset.image) + '" alt="" style="border: 2px solid ' + asset.tint + '" />'
          : asset.bubble
            ? '<div class="asset-glyph asset-bubble" style="--bubble-bg:' + asset.tint + '26; --bubble-line:' + asset.tint + '; background:' + asset.tint + '26; border-color:' + asset.tint + '; color:' + asset.tint + '">' + esc(asset.glyph) + '</div>'
            : '<div class="asset-glyph" style="background:' + asset.tint + '26; border-color:' + asset.tint + '; color:' + asset.tint + '">' + esc(asset.glyph) + '</div>';
        const icon = L.divIcon({
          className: '',
          iconAnchor: [20, 20],
          iconSize: [150, 40],
          html:
            '<div class="asset-marker">' +
            avatar +
            '<div class="asset-text">' +
            '<span class="asset-amount" style="color:' + asset.tint + '">' + esc(asset.amount) + '</span>' +
            '<span class="asset-price">' + esc(asset.value) + '</span>' +
            '</div>' +
            '</div>',
        });
        const marker = L.marker([asset.lat, asset.lng], { icon: icon }).addTo(map);
        marker.bindPopup(
          '<div class="asset-popup">' +
            '<div class="asset-popup-title">' + esc(asset.title) + '</div>' +
            '<div class="asset-popup-subtitle">' + esc(asset.subtitle) + '</div>' +
            '<div class="asset-popup-meta" style="color:' + asset.tint + '">' + esc(asset.amount) + ' · ' + esc(asset.value) + '</div>' +
            (asset.badge ? '<span class="asset-popup-badge" style="background:' + asset.tint + '26; color:' + asset.tint + '">' + esc(asset.badge) + '</span>' : '') +
            '<div class="asset-popup-subtitle" style="margin-top:6px">' + esc(asset.categoryLabel) + '</div>' +
            '</div>'
        );
        marker.on('click', function () {
          const node = marker.getElement() && marker.getElement().querySelector('.asset-marker');
          if (!node || !node.animate) return;
          if (node.getAnimations) {
            node.getAnimations().forEach(function (animation) { animation.cancel(); });
          }
          node.animate(
            [{ transform: 'scale(0.7)' }, { transform: 'scale(1)' }],
            { duration: 250, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }
          );
        });
      });
    </script>
  </body>
</html>`
}
