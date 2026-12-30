import destinationSeed from './destinations.json';

// Local reference data remains useful for trip creation and destination detail screens.
// Explorer reads the live catalog from Firestore.
export const destinations = destinationSeed;

export function getDestination(id) {
  return destinations.find((destination) => destination.id === id);
}
