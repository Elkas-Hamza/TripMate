export function buildRouteMapHtml(points, accent = '#0F7A6C', options = {}) {
  const {
    interactive = false,
    connectDestinationsOnly = false,
  } = options;

  let destCounter = 0;
  const safePoints = (Array.isArray(points) ? points : [])
    .filter((point) => {
      const lat = point?.latitude;
      const lng = point?.longitude;
      if (
        lat === null ||
        lat === undefined ||
        lat === '' ||
        lng === null ||
        lng === undefined ||
        lng === ''
      ) {
        return false;
      }
      const numLat = Number(lat);
      const numLng = Number(lng);
      if (!Number.isFinite(numLat) || !Number.isFinite(numLng)) return false;
      return !(numLat === 0 && numLng === 0);
    })
    .map((point, index) => {
      const isDestination = point.kind === 'destination';
      if (isDestination) destCounter += 1;
      return {
        kind: point.kind || 'stop',
        order: isDestination ? point.order || destCounter : index + 1,
        latitude: Number(point.latitude),
        longitude: Number(point.longitude),
        title: point.title || '',
        subtitle: point.subtitle || '',
        color: isDestination ? accent : point.color || '#3B82F6',
      };
    });

  const pointsJson = JSON.stringify(safePoints).replace(/</g, '\\u003c');
  const accentJson = JSON.stringify(accent);

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" onerror="this.onerror=null;this.href='https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css';" />
<style>
  html, body, #map {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    background: #E5E7EB;
    overflow: hidden;
  }
  .leaflet-container {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    background: #E5E7EB;
  }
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
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
  }
  .activity-marker {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    border: 2.5px solid #FFFFFF;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
  }
  .offline-msg {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 100%;
    padding: 16px;
    text-align: center;
    font-size: 13px;
    color: #6B6B66;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  }
</style>
</head>
<body>
<div id="map"></div>
<script>
(function () {
  function initMap() {
    if (typeof L === 'undefined') {
      document.getElementById('map').innerHTML =
        '<div class="offline-msg">Carte indisponible hors connexion.</div>';
      return;
    }

    var points = ${pointsJson};
    var accent = ${accentJson};
    var interactive = ${JSON.stringify(Boolean(interactive))};
    var connectDestinationsOnly = ${JSON.stringify(Boolean(connectDestinationsOnly))};

    var map = L.map('map', {
      zoomControl: true,
      attributionControl: true,
      dragging: interactive,
      tap: interactive,
      touchZoom: true,
      doubleClickZoom: true,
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

    var destCoords = points
      .filter(function (point) { return point.kind === 'destination'; })
      .map(function (point) { return [point.latitude, point.longitude]; });
    var allCoords = points.map(function (point) {
      return [point.latitude, point.longitude];
    });

    var lineCoords =
      connectDestinationsOnly && destCoords.length >= 2
        ? destCoords
        : (!connectDestinationsOnly && allCoords.length >= 2 ? allCoords : []);

    if (lineCoords.length >= 2) {
      L.polyline(lineCoords, {
        color: accent,
        weight: 3.5,
        opacity: 0.9,
      }).addTo(map);
    }

    points.forEach(function (point) {
      var isActivityDot = connectDestinationsOnly && point.kind === 'activity';
      var icon = isActivityDot
        ? L.divIcon({
            className: '',
            html:
              '<div class="activity-marker" style="background:' +
              escapeHtml(point.color) +
              '"></div>',
            iconSize: [16, 16],
            iconAnchor: [8, 8],
            popupAnchor: [0, -10],
          })
        : L.divIcon({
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
      var prefix = isActivityDot ? '' : point.order + '. ';
      var popup =
        '<strong>' +
        escapeHtml(prefix + point.title) +
        '</strong>' +
        (point.subtitle ? '<br/>' + escapeHtml(point.subtitle) : '');
      marker.bindPopup(popup);
    });

    function fit() {
      map.invalidateSize();
      if (!interactive) {
        map.setMinZoom(0);
      }
      if (allCoords.length === 1) {
        map.setView(allCoords[0], 13);
      } else if (allCoords.length > 1) {
        map.fitBounds(allCoords, { padding: [28, 28], maxZoom: 15 });
      } else {
        map.setView([31.7917, -7.0926], 5);
      }
      if (!interactive) {
        map.setMinZoom(map.getZoom());
      }
    }

    fit();
    setTimeout(fit, 180);
  }

  function loadLeaflet(urls, idx) {
    if (idx >= urls.length) {
      initMap();
      return;
    }
    var script = document.createElement('script');
    script.src = urls[idx];
    script.onload = initMap;
    script.onerror = function () { loadLeaflet(urls, idx + 1); };
    document.body.appendChild(script);
  }

  loadLeaflet([
    'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
    'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js'
  ], 0);
})();
</script>
</body>
</html>`;
}
