const DAY_MS = 86400000;

const startOfDay = (date) => {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
};

export function parseTripDate(value) {
  if (typeof value !== 'string') return null;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('fr');
}

export function getTripStatus(trip, today = new Date()) {
  const start = parseTripDate(trip?.startDate);
  const end = parseTripDate(trip?.endDate);
  if (!start || !end) return null;

  const now = startOfDay(today);
  if (now < start) {
    return { kind: 'upcoming', daysUntil: Math.round((start - now) / DAY_MS) };
  }
  if (now <= end) {
    return {
      kind: 'ongoing',
      currentDay: Math.round((now - start) / DAY_MS) + 1,
      totalDays: Math.round((end - start) / DAY_MS) + 1,
    };
  }
  return { kind: 'past' };
}

export function isTripPastDue(trip, today = new Date()) {
  const end = parseTripDate(trip?.endDate);
  if (!end) return false;
  return startOfDay(today) > end;
}

export function tripsOverlapInTime(firstTrip, secondTrip) {
  const firstStart = parseTripDate(firstTrip?.startDate);
  const firstEnd = parseTripDate(firstTrip?.endDate);
  const secondStart = parseTripDate(secondTrip?.startDate);
  const secondEnd = parseTripDate(secondTrip?.endDate);
  if (!firstStart || !firstEnd || !secondStart || !secondEnd) return false;
  return firstStart <= secondEnd && secondStart <= firstEnd;
}

// Un voyage en cours passe avant les voyages à venir, puis on prend le plus proche.
export function pickHomeTrip(trips, today = new Date()) {
  const candidates = trips
    .map((trip) => ({ trip, status: getTripStatus(trip, today) }))
    .filter((item) => item.status && item.status.kind !== 'past');

  const ongoing = candidates.find((item) => item.status.kind === 'ongoing');
  if (ongoing) return ongoing;

  return candidates.sort(
    (first, second) =>
      parseTripDate(first.trip.startDate) - parseTripDate(second.trip.startDate)
  )[0] ?? null;
}

function toCoordinate(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

// Transforme un voyage public Firestore en carte de destination pour Home / Favoris.
export function tripToCatalogItem(trip) {
  if (!trip?.id) return null;

  const destinations = Array.isArray(trip.destinations) ? trip.destinations : [];
  const first = destinations[0] || {};
  const name =
    first.name || first.city || first.place || trip.title || 'Voyage sans titre';

  const enrolledCount =
    Number(trip.enrolledCount ?? trip.participantsCount ?? trip.enrollmentsCount) || 0;

  return {
    id: trip.id,
    tripId: trip.id,
    trip,
    source: 'trip',
    name,
    country: first.country || '',
    capital: first.capital || '',
    language: first.language || '',
    currency: first.currency || '',
    category: trip.category || first.category || 'Voyages',
    rating: Number(trip.rating) || 0,
    enrolledCount,
    description: first.description || trip.description || '',
    highlights: Array.isArray(first.highlights) ? first.highlights : [],
    latitude: toCoordinate(first.latitude),
    longitude: toCoordinate(first.longitude),
    image: first.image ?? trip.image ?? null,
  };
}

// Le voyage ne stocke pas d'image : on la reprend du catalogue quand le nom correspond.
export function resolveTripDestination(trip, catalog) {
  const first = Array.isArray(trip?.destinations) ? trip.destinations[0] : null;
  if (!first) return null;

  const label = first.city || first.name || first.place || '';
  const match = catalog.find((item) => normalizeText(item.name) === normalizeText(label));

  return {
    name: label,
    country: first.country || match?.country || '',
    image: first.image ?? match?.image ?? null,
    latitude: Number.isFinite(first.latitude) ? first.latitude : match?.latitude ?? null,
    longitude: Number.isFinite(first.longitude) ? first.longitude : match?.longitude ?? null,
  };
}
