import { DISCOVERABLE_ITEMS, DISCOVERY_CATEGORIES } from '@/features/discovery/data/discoverable-items'

export type DropsMapCoords = {
  latitude: number
  longitude: number
} | null

const DEFAULT_COORDS: DropsMapCoords = { latitude: 6.5244, longitude: 3.3792 }

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/**
 * Heterogeneous pin shapes per category — no fabricated glyph "icons" for
 * items that have none, and no borders anywhere. Real token images sit
 * inside a CoinGecko-green pill with their text; everything else is told
 * apart by container shape: solid diamond (Seek Points), purple speech
 * bubble carrying the note text (Notes), text-only pill (Sponsored),
 * pointed tag (Opportunities), green pointed tag (image-less tokens),
 * colour swatch (text Discoveries). All pin visuals are 20px.
 */
function pinShapeFor(item: (typeof DISCOVERABLE_ITEMS)[number]): string {
  switch (item.category) {
    case 'note':
      return 'bubble'
    case 'seek-points':
      return 'diamond'
    case 'sponsored':
      return 'pill'
    case 'opportunity':
      return 'tag'
    case 'discovery':
      return item.image ? 'coin' : 'bar'
    case 'geodrop':
      return item.image ? 'coin' : 'tag-green'
  }
}

export function createDropsMapHtml(coords: DropsMapCoords) {
  const latitude = coords?.latitude ?? DEFAULT_COORDS!.latitude
  const longitude = coords?.longitude ?? DEFAULT_COORDS!.longitude
  const markers = DISCOVERABLE_ITEMS.map((item) => ({
    amount: item.amountText,
    badge: item.badge,
    bubbleText: item.title.length > 46 ? `${item.title.slice(0, 45)}…` : item.title,
    categoryLabel: DISCOVERY_CATEGORIES[item.category].label,
    glyph: item.glyph,
    image: item.image,
    lat: latitude + item.latOffset,
    lng: longitude + item.lngOffset,
    shape: pinShapeFor(item),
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
      .asset-marker {
        align-items: center;
        background: rgba(8,10,12,0.88);
        border-radius: 999px;
        cursor: pointer;
        display: flex;
        gap: 6px;
        padding: 5px 10px 5px 6px;
        transform-origin: 17px 50%;
        will-change: transform;
        -webkit-tap-highlight-color: transparent;
      }
      .asset-logo {
        border-radius: 15%;
        flex: 0 0 20px;
        height: 20px;
        object-fit: cover;
        width: 20px;
      }
      .pin-diamond {
        border-radius: 3px;
        flex: 0 0 auto;
        height: 15px;
        margin: 0 3px;
        transform: rotate(45deg);
        width: 15px;
      }
      .pin-swatch {
        border-radius: 15%;
        flex: 0 0 20px;
        height: 20px;
        width: 20px;
      }
      .asset-bubble {
        background: var(--bubble-bg);
        border-radius: 12px;
        color: #ffffff;
        cursor: pointer;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 10.5px;
        line-height: 1.3;
        max-width: 168px;
        padding: 7px 9px;
        position: relative;
        transform-origin: 22px 80%;
        will-change: transform;
        -webkit-tap-highlight-color: transparent;
      }
      .asset-bubble::after {
        background: var(--bubble-bg);
        content: '';
        height: 9px;
        left: 13px;
        position: absolute;
        top: calc(100% - 6px);
        transform: rotate(45deg);
        width: 9px;
      }
      .asset-text {
        display: flex;
        flex: 0 0 auto;
        flex-direction: column;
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
      .leaflet-popup-content-wrapper { background: #151a20; border-radius: 12px; box-shadow: 0 10px 28px rgba(0,0,0,0.5); color: #ffffff; }
      .leaflet-popup-content { margin: 12px 14px; }
      .leaflet-popup-tip { background: #151a20; }
      .leaflet-popup-close-button { color: rgba(255,255,255,0.65) !important; }
      .asset-popup { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; min-width: 170px; }
      .asset-popup-title { color: #ffffff; font-size: 13px; font-weight: 700; line-height: 1.3; }
      .asset-popup-subtitle { color: rgba(255,255,255,0.55); font-size: 11px; line-height: 1.35; margin-top: 2px; }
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
        let html;
        let iconSize = [150, 40];
        let iconAnchor = [20, 20];
        if (asset.shape === 'bubble') {
          html =
            '<div class="asset-bubble" style="--bubble-bg:' + asset.tint + '">' +
            esc(asset.bubbleText) +
            '</div>';
          iconSize = [176, 72];
          iconAnchor = [22, 36];
        } else {
          const isGreen = asset.shape === 'coin' || asset.shape === 'tag-green';
          const avatar =
            asset.shape === 'coin'
              ? '<img class="asset-logo" src="' + esc(asset.image) + '" alt="" />'
              : asset.shape === 'diamond'
                ? '<div class="pin-diamond" style="background:' + asset.tint + '"></div>'
                : asset.shape === 'bar'
                  ? '<div class="pin-swatch" style="background:' + asset.tint + '"></div>'
                  : '';
          const containerStyle =
            asset.shape === 'coin'
              ? 'background:#8DC63F'
              : asset.shape === 'tag-green'
                ? 'background:#8DC63F; clip-path:polygon(10px 0, 100% 0, 100% 100%, 10px 100%, 0 50%); padding-left:18px'
                : asset.shape === 'tag'
                  ? 'clip-path:polygon(10px 0, 100% 0, 100% 100%, 10px 100%, 0 50%); padding-left:18px'
                  : '';
          const amountColor = isGreen ? '#13250a' : asset.tint;
          const valueStyle = isGreen ? ' style="color:rgba(0,0,0,0.62)"' : '';
          html =
            '<div class="asset-marker"' + (containerStyle ? ' style="' + containerStyle + '"' : '') + '>' +
            avatar +
            '<div class="asset-text">' +
            '<span class="asset-amount" style="color:' + amountColor + '">' + esc(asset.amount) + '</span>' +
            '<span class="asset-price"' + valueStyle + '>' + esc(asset.value) + '</span>' +
            '</div>' +
            '</div>';
        }
        const icon = L.divIcon({
          className: '',
          iconAnchor: iconAnchor,
          iconSize: iconSize,
          html: html,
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
          const node = marker.getElement() && marker.getElement().querySelector('.asset-marker, .asset-bubble');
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
