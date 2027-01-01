import { updateTrip } from './trips';
import { normalizeText } from '../../utils/trips';

export function hasDestination(trip, destination) {
  if (!trip || !destination) return false;
  const wanted = normalizeText(destination.name);
  return (trip.destinations || []).some(
    (item) => normalizeText(item.city || item.name || item.place) === wanted
  );
}

export function toTripDestination(destination) {
  return {
    name: destination.name,
    city: destination.name,
    country: destination.country || '',
    latitude: Number.isFinite(destination.latitude) ? destination.latitude : null,
    longitude: Number.isFinite(destination.longitude) ? destination.longitude : null,
    image: destination.image?.uri ? { uri: destination.image.uri } : null,
  };
}

// Retourne 'added' ou 'duplicate'. Seul le propriétaire du voyage peut le modifier.
export async function addDestinationToTrip(uid, trip, destination) {
  if (hasDestination(trip, destination)) return 'duplicate';

  await updateTrip(uid, trip.id, {
    destinations: [...(trip.destinations || []), toTripDestination(destination)],
  });
  return 'added';
}

// Retourne 'removed', 'absent' ou 'last' (un voyage garde au moins une destination).
export async function removeDestinationFromTrip(uid, trip, destination) {
  if (!hasDestination(trip, destination)) return 'absent';

  const wanted = normalizeText(destination.name);
  const remaining = (trip.destinations || []).filter(
    (item) => normalizeText(item.city || item.name || item.place) !== wanted
  );
  if (remaining.length === 0) return 'last';

  await updateTrip(uid, trip.id, { destinations: remaining });
  return 'removed';
}
