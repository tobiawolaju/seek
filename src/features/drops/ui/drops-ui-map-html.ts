export type DropsMapCoords = {
  latitude: number
  longitude: number
} | null

const DEFAULT_COORDS: DropsMapCoords = { latitude: 6.5244, longitude: 3.3792 }

const COINGECKO_GREEN = '#8DC63F'

type DiscoverableDrop = {
  amount: string
  latOffset: number
  lngOffset: number
  logo: string
  price: string
  symbol: string
}

const DISCOVERABLE_DROPS: DiscoverableDrop[] = [
  {
    amount: '363 SOL',
    latOffset: 0.0016,
    lngOffset: 0.0011,
    logo: 'https://coin-images.coingecko.com/coins/images/4128/large/solana.png?1718769756',
    price: '$59.05',
    symbol: 'SOL',
  },
  {
    amount: '4.2M BONK',
    latOffset: -0.0012,
    lngOffset: 0.0018,
    logo: 'https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg?1696527587',
    price: '$0.00000187',
    symbol: 'BONK',
  },
  {
    amount: '1,204 POPCAT',
    latOffset: 0.0008,
    lngOffset: -0.0017,
    logo: 'https://coin-images.coingecko.com/coins/images/33760/large/image.jpg?1702964227',
    price: '$0.0243',
    symbol: 'POPCAT',
  },
  {
    amount: '2,500 JUP',
    latOffset: -0.0018,
    lngOffset: -0.0011,
    logo: 'https://coin-images.coingecko.com/coins/images/34188/large/jup.png?1704266489',
    price: '$0.1985',
    symbol: 'JUP',
  },
]

export function createDropsMapHtml(coords: DropsMapCoords) {
  const latitude = coords?.latitude ?? DEFAULT_COORDS!.latitude
  const longitude = coords?.longitude ?? DEFAULT_COORDS!.longitude
  const markers = DISCOVERABLE_DROPS.map((drop) => ({
    ...drop,
    lat: latitude + drop.latOffset,
    lng: longitude + drop.lngOffset,
  }))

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
        border: 2px solid #000000;
        border-radius: 50%;
        flex: 0 0 40px;
        height: 40px;
        object-fit: cover;
        width: 40px;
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
        color: ${COINGECKO_GREEN};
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
    </style>
  </head>
  <body>
    <div id="map"></div>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <script>
      const map = L.map('map', { zoomControl: false, attributionControl: true }).setView([${latitude}, ${longitude}], 17);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);

      const assets = ${JSON.stringify(markers)};

      assets.forEach(function (asset) {
        const icon = L.divIcon({
          className: '',
          iconAnchor: [20, 20],
          iconSize: [150, 40],
          html:
            '<div class="asset-marker">' +
            '<img class="asset-logo" src="' + asset.logo + '" alt="" />' +
            '<div class="asset-text">' +
            '<span class="asset-amount">' + asset.amount + '</span>' +
            '<span class="asset-price">' + asset.price + '</span>' +
            '</div>' +
            '</div>',
        });
        const marker = L.marker([asset.lat, asset.lng], { icon: icon }).addTo(map);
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
