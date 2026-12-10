export type DropsMapCoords = {
  latitude: number
  longitude: number
} | null

const DEFAULT_COORDS: DropsMapCoords = { latitude: 6.5244, longitude: 3.3792 }

function dropMarkers(latitude: number, longitude: number) {
  return [
    { color: '#14F195', label: 'KMNO drop', lat: latitude + 0.0016, lng: longitude + 0.0011 },
    { color: '#9945FF', label: 'JUP drop', lat: latitude - 0.0012, lng: longitude + 0.0018 },
    { color: '#F59E0B', label: 'USDC drop', lat: latitude + 0.0008, lng: longitude - 0.0017 },
  ]
}

export function createDropsMapHtml(coords: DropsMapCoords) {
  const latitude = coords?.latitude ?? DEFAULT_COORDS!.latitude
  const longitude = coords?.longitude ?? DEFAULT_COORDS!.longitude
  const markers = dropMarkers(latitude, longitude)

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
      .drop-pin { border-radius: 50%; border: 2px solid #ffffff; box-shadow: 0 0 12px rgba(0,0,0,0.5); }
      .you-pin { border-radius: 50%; background: #14F195; border: 3px solid #ffffff; box-shadow: 0 0 0 6px rgba(20,241,149,0.25); }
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

      L.circleMarker([${latitude}, ${longitude}], {
        radius: 7,
        className: 'you-pin',
        color: '#ffffff',
        weight: 3,
        fillColor: '#14F195',
        fillOpacity: 1,
      }).addTo(map).bindPopup('You are here');

      ${markers
        .map(
          (marker) => `L.circleMarker([${marker.lat}, ${marker.lng}], {
        radius: 9,
        className: 'drop-pin',
        color: '#ffffff',
        weight: 2,
        fillColor: '${marker.color}',
        fillOpacity: 1,
      }).addTo(map).bindPopup('${marker.label}');`,
        )
        .join('\n      ')}
    </script>
  </body>
</html>`
}
