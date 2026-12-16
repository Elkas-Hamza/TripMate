const addDays = (days) => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return date;
};

export const currentTrip = {
  title: 'Printemps au Japon',
  destinationId: 'kyoto',
  startDate: addDays(23),
  endDate: addDays(30),
  ongoingDay: 3,
  totalDays: 8,
};

export const draftTrip = {
  title: 'Week-end à Lisbonne',
  step: 2,
  totalSteps: 3,
};

export const categories = ['Tout', 'Montagnes', 'Îles', 'Plages', 'Villes'];

export const popularDestinationIds = ['santorin', 'chamonix', 'kyoto', 'lisbonne', 'reykjavik'];

export const inspirations = [
  { id: 'islande', title: 'Islande', capital: 'Reykjavik', language: 'Islandais', image: null },
  { id: 'japon', title: 'Japon', capital: 'Tokyo', language: 'Japonais', image: null },
];

export const previewStates = ['Prévu', 'En cours', 'Nouveau', 'Chargement'];
