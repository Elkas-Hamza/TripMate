export function buildRouteMapHtml(points, accent = '#0F7A6C') {
  const safePoints = (Array.isArray(points) ? points : [])
    .filter(
      (point) =>
        Number.isFinite(point?.latitude) && Number.isFinite(point?.longitude)
    )
    .map((point, index) => ({
      order: index + 1,
      latitude: point.latitude,
      longitude: point.longitude,
      title: point.title || '',
      subtitle: point.subtitle || '',
      color: point.kind === 'destination' ? accent : point.color || accent,
    }));
  const pointsJson = JSON.stringify(safePoints).replace(/</g, '\\u003c');
  const accentJson = JSON.stringify(accent);

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<style>
  html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #E5E7EB; }
  .leaflet-container { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
  .route-marker {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    color: #FFFFFF;
    font-size: 12px;
    font-weight: 700;
    border: 2px solid #FFFFFF;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
  }
</style>
</head>
<body>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
(function () {
  var points = ${pointsJson};
  var accent = ${accentJson};
  var map = L.map('map', {
    zoomControl: true,
    attributionControl: true,
    dragging: false,
    scrollWheelZoom: false,
    boxZoom: false,
    keyboard: false,
  });
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap'
  }).addTo(map);

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  var coords = points.map(function (point) {
    return [point.latitude, point.longitude];
  });

  if (coords.length >= 2) {
    L.polyline(coords, { color: accent, weight: 4, opacity: 0.9 }).addTo(map);
  }

  points.forEach(function (point) {
    var icon = L.divIcon({
      className: '',
      html:
        '<div class="route-marker" style="background:' +
        escapeHtml(point.color) +
        '">' +
        point.order +
        '</div>',
      iconSize: [26, 26],
      iconAnchor: [13, 13],
      popupAnchor: [0, -14],
    });
    var marker = L.marker([point.latitude, point.longitude], { icon: icon }).addTo(map);
    var popup =
      '<strong>' +
      escapeHtml(point.order + '. ' + point.title) +
      '</strong>' +
      (point.subtitle ? '<br/>' + escapeHtml(point.subtitle) : '');
    marker.bindPopup(popup);
  });

  function fit() {
    map.invalidateSize();
    map.setMinZoom(0);
    if (coords.length === 1) {
      map.setView(coords[0], 16);
    } else if (coords.length > 1) {
      map.fitBounds(coords, { padding: [2, 2] });
    } else {
      map.setView([33.5731, -7.5898], 5);
    }
    map.setMinZoom(map.getZoom());
  }

  fit();
  setTimeout(fit, 150);
})();
</script>
</body>
</html>`;
}
