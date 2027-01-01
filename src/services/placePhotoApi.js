const PHOTO_TIMEOUT_MS = 4500;
const PHOTO_WIDTH = 1200;
const WIKIVOYAGE_ENDPOINTS = [
  'https://fr.wikivoyage.org/w/api.php',
  'https://en.wikivoyage.org/w/api.php',
];
const WIKIPEDIA_ENDPOINTS = [
  'https://fr.wikipedia.org/w/api.php',
  'https://en.wikipedia.org/w/api.php',
];

// Images that are maps, flags, coats of arms, portraits of logos, etc. are not travel photos.
const BAD_IMAGE_PATTERN =
  /(^|[_\-\s(])(map|carte|plan|locator|location|flag|drapeau|coat[_\-\s]?of[_\-\s]?arms|armoiries|blason|logo|seal|sceau|emblem|embleme|satellite|orthographic|topographic|relief|diagram|chart|icon|symbol|portrait|montage|collage)([_\-\s.)]|$)|(landsat|satellite|orthographic|topographic|locator|flag_of|coat_of_arms|map_of)/i;
const GENERIC_TITLE_PATTERN =
  /\b(list of|tourism|tourisme|tourist attraction|attraction touristique)\b|^Monument historique \(France\)$/i;

function buildExactPageUrl(endpoint, title) {
  const params = new URLSearchParams({
    action: 'query',
    titles: title,
    prop: 'pageimages',
    piprop: 'thumbnail',
    pithumbsize: String(PHOTO_WIDTH),
    redirects: '1',
    format: 'json',
    origin: '*',
  });
  return `${endpoint}?${params.toString()}`;
}

function buildSearchUrl(endpoint, query, limit = 4) {
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: query,
    gsrnamespace: '0',
    gsrlimit: String(limit),
    prop: 'pageimages',
    piprop: 'thumbnail',
    pithumbsize: String(PHOTO_WIDTH),
    format: 'json',
    origin: '*',
  });
  return `${endpoint}?${params.toString()}`;
}

async function fetchJson(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PHOTO_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'TripMateApp/1.0 (https://github.com/Elkas-Hamza/TripMate)',
      },
    });
    if (!response.ok) {
      throw new Error(`Wikimedia returned HTTP ${response.status}.`);
    }
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

export function isUsablePlacePhotoUrl(url) {
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return false;

  let decoded = url;
  try {
    decoded = decodeURIComponent(url);
  } catch {
    decoded = url;
  }

  // Reject SVG files (including Wikimedia's "....svg.png" thumbnails).
  if (/\.svg(\.|$)/i.test(decoded)) return false;

  const filename = decoded.split('/').pop()?.split('?')[0] || '';
  return Boolean(filename) && !BAD_IMAGE_PATTERN.test(filename);
}

function isUsefulPage(page) {
  const title = String(page?.title || '').trim();
  if (!title) return false;
  if (GENERIC_TITLE_PATTERN.test(title)) return false;
  return title.length <= 80;
}

async function fetchExactPageImage(endpoint, title) {
  const data = await fetchJson(buildExactPageUrl(endpoint, title));
  const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
  for (const page of pages) {
    const source = page?.thumbnail?.source;
    if (isUsablePlacePhotoUrl(source)) return source;
  }
  return null;
}

async function searchImages(endpoint, query) {
  const data = await fetchJson(buildSearchUrl(endpoint, query));
  const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
  pages.sort((first, second) => (first?.index ?? 99) - (second?.index ?? 99));

  for (const page of pages) {
    if (!isUsefulPage(page)) continue;
    const source = page?.thumbnail?.source;
    if (isUsablePlacePhotoUrl(source)) return source;
  }
  return null;
}

async function tryAcrossEndpoints(endpoints, handler, ...args) {
  const results = await Promise.allSettled(
    endpoints.map((endpoint) => handler(endpoint, ...args))
  );
  for (const result of results) {
    if (result.status === 'fulfilled' && result.value) {
      return result.value;
    }
  }
  return null;
}

async function findPlacePhotoUrl(placeName, country) {
  const countryText = String(country || '').trim();

  // 1. Wikipedia page image for the destination article (maps/flags/collages are filtered out).
  const wikipediaImage = await tryAcrossEndpoints(
    WIKIPEDIA_ENDPOINTS,
    fetchExactPageImage,
    placeName
  );
  if (wikipediaImage) return wikipediaImage;

  // 2. Wikivoyage page image: usually a landmark or scenic travel photo.
  const wikivoyageImage = await tryAcrossEndpoints(
    WIKIVOYAGE_ENDPOINTS,
    fetchExactPageImage,
    placeName
  );
  if (wikivoyageImage) return wikivoyageImage;

  // 3. Last resort: search for a famous monument/landmark of the place.
  const landmarkQueries = [
    `${placeName} monument ${countryText}`.trim(),
    `${placeName} landmark ${countryText}`.trim(),
  ];
  for (const query of landmarkQueries) {
    const landmarkImage = await tryAcrossEndpoints(
      WIKIPEDIA_ENDPOINTS,
      searchImages,
      query
    );
    if (landmarkImage) return landmarkImage;
  }
  return null;
}

export async function fetchPlacePhotoUrl({ name, city, country } = {}) {
  const placeName = String(name || city || '').trim();
  if (!placeName) return null;

  let timeoutId;
  try {
    return await Promise.race([
      findPlacePhotoUrl(placeName, country),
      new Promise((resolve) => {
        timeoutId = setTimeout(() => resolve(null), PHOTO_TIMEOUT_MS * 2);
      }),
    ]);
  } catch (error) {
    console.warn('Photo de destination introuvable', placeName, error);
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function attachPlacePhotos(destinations) {
  const safeDestinations = Array.isArray(destinations) ? destinations : [];
  return Promise.all(
    safeDestinations.map(async (destination) => {
      if (!destination || typeof destination !== 'object') return destination;
      if (destination?.image?.uri) return destination;

      const name =
        destination.name || destination.city || destination.place || '';
      if (!String(name).trim()) return destination;

      try {
        const photoUrl = await fetchPlacePhotoUrl({
          name,
          city: destination.city,
          country: destination.country,
        });
        return photoUrl ? { ...destination, image: { uri: photoUrl } } : destination;
      } catch (error) {
        console.warn('Photo de destination introuvable', name, error);
        return destination;
      }
    })
  );
}
