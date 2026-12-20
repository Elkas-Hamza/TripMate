const NOMINATIM_HEADERS = {
  'User-Agent': 'TripMateApp/1.0',
  'Accept-Language': 'fr',
};

// 1. Recherche rapide par texte (Photon - conçu pour l'autocomplétion)
export async function searchPlaces(query) {
  if (!query || query.trim().length < 2) return [];
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(
      query.trim()
    )}&limit=6&lang=fr`;
    const res = await fetch(url);
    const data = await res.json();

    if (!data || !Array.isArray(data.features)) return [];

    return data.features.map((feature, index) => {
      const p = feature.properties || {};
      const [longitude, latitude] = feature.geometry.coordinates;

      const place = p.name || p.street || p.district || 'Lieu';
      const city = p.city || p.town || p.village || p.state || '';
      const country = p.country || '';

      return {
        id: `${p.osm_id || index}_${latitude}_${longitude}`,
        place,
        city,
        country,
        displayName: [place, city, country].filter(Boolean).join(', '),
        shortLabel: [place, city, country].filter(Boolean).join(', '),
        latitude,
        longitude,
      };
    });
  } catch (e) {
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
  } catch (e) {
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