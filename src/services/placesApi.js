const NOMINATIM_HEADERS = {
  'User-Agent': 'TripMateApp/1.0',
  'Accept-Language': 'fr',
};

const PLACE_SEARCH_TIMEOUT_MS = 5000;

// 1. Recherche rapide par texte (Photon - conçu pour l'autocomplétion)
export async function searchPlaces(query, options = {}) {
  if (typeof query !== 'string' || query.trim().length < 2) return [];

  const searchQuery = query.trim();
  const firstText = (...values) => {
    const value = values.find(
      (item) => typeof item === 'string' && item.trim().length > 0
    );
    return value ? value.trim() : '';
  };
  const fetchJson = async (url, provider) => {
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      PLACE_SEARCH_TIMEOUT_MS
    );

    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) {
        throw new Error(`${provider} returned HTTP ${response.status}.`);
      }
      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  };
  const mapPhotonFeature = (feature, index) => {
    const properties = feature?.properties || {};
    const coordinates = feature?.geometry?.coordinates;
    if (!Array.isArray(coordinates) || coordinates.length < 2) return null;

    const [longitude, latitude] = coordinates;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

    const city = firstText(
      properties.city,
      properties.town,
      properties.village,
      properties.municipality,
      properties.state
    );
    const place = firstText(
      properties.name,
      properties.street,
      properties.district,
      city
    );
    if (!place && !city) return null;

    const country = firstText(properties.country);
    const osmId = properties.osm_id || index;
    return {
      id: `${osmId}_${latitude}_${longitude}`,
      place: place || city,
      city,
      country,
      displayName: [place || city, city, country].filter(Boolean).join(', '),
      shortLabel: [place || city, city, country].filter(Boolean).join(', '),
      latitude,
      longitude,
      source: 'photon',
    };
  };

  let photonError = null;
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(
      searchQuery
    )}&limit=6&lang=fr`;
    const data = await fetchJson(url, 'Photon');
    if (!Array.isArray(data?.features)) {
      throw new Error('Photon returned an invalid response.');
    }

    const destinations = data.features
      .map(mapPhotonFeature)
      .filter(Boolean);
    if (destinations.length > 0) return destinations;
    if (data.features.length > 0) {
      photonError = new Error('Photon returned no valid destination features.');
    }
  } catch (error) {
    photonError = error;
  }

  if (options?.allowOpenMeteoFallback !== true) {
    if (photonError) {
      console.warn('Erreur searchPlaces:', photonError);
      if (typeof options?.onError === 'function') options.onError(photonError);
    }
    return [];
  }

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      searchQuery
    )}&count=8&language=fr&format=json`;
    const data = await fetchJson(url, 'Open-Meteo');
    if (!Array.isArray(data?.results)) {
      throw new Error('Open-Meteo returned an invalid response.');
    }

    const cityResults = data.results.filter(
      (result) =>
        typeof result?.feature_code !== 'string' ||
        result.feature_code.startsWith('PPL')
    );
    const destinations = cityResults
      .map((result) => {
        const place = firstText(result?.name);
        const { latitude, longitude } = result || {};
        if (
          !place ||
          !Number.isFinite(latitude) ||
          !Number.isFinite(longitude)
        ) {
          return null;
        }

        const country = firstText(result.country);
        const admin1 = firstText(result.admin1);
        const displayName = [place, admin1, country]
          .filter(Boolean)
          .join(', ');
        return {
          id: `open-meteo_${result.id ?? `${place}_${latitude}_${longitude}`}`,
          place,
          city: place,
          country,
          displayName,
          shortLabel: displayName,
          latitude,
          longitude,
          source: 'open-meteo',
        };
      })
      .filter(Boolean);

    if (cityResults.length > 0 && destinations.length === 0) {
      throw new Error('Open-Meteo returned no valid destination results.');
    }
    if (destinations.length > 0) return destinations;
    if (photonError) throw photonError;
    return [];
  } catch (fallbackError) {
    const error = photonError
      ? new Error(
          `Photon failed: ${photonError.message || photonError}. Open-Meteo failed: ${fallbackError.message || fallbackError}.`
        )
      : fallbackError;
    console.warn('Erreur searchPlaces:', error);
    if (typeof options?.onError === 'function') options.onError(error);
    return [];
  }
}

// 2. Reverse Geocoding rapide (clic sur la carte -> Lieu + Ville + Pays)
export async function reverseGeocode(latitude, longitude) {
  try {
    const url = `https://photon.komoot.io/reverse?lat=${latitude}&lon=${longitude}&lang=fr`;
    const res = await fetch(url);
    const data = await res.json();

    const p = data?.features?.[0]?.properties;
    if (p) {
      const place = p.name || p.street || p.district || 'Lieu sélectionné';
      const city = p.city || p.town || p.village || p.state || '';
      const country = p.country || '';

      return {
        place,
        city,
        country,
        displayName: [place, city, country].filter(Boolean).join(', '),
        shortLabel: [place, city, country].filter(Boolean).join(', '),
        latitude,
        longitude,
      };
    }

    // Fallback Nominatim si Photon n'a pas de résultat précis
    const nomUrl = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${latitude}&lon=${longitude}`;
    const nomRes = await fetch(nomUrl, { headers: NOMINATIM_HEADERS });
    const nomData = await nomRes.json();
    const addr = nomData.address || {};
    const city = addr.city || addr.town || addr.village || addr.state || '';
    const country = addr.country || '';
    const place = addr.amenity || addr.tourism || addr.road || nomData.name || 'Lieu sélectionné';

    return {
      place,
      city,
      country,
      shortLabel: [place, city, country].filter(Boolean).join(', '),
      latitude,
      longitude,
    };
  } catch {
    return {
      place: 'Lieu sélectionné',
      city: '',
      country: '',
      shortLabel: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
      latitude,
      longitude,
    };
  }
}