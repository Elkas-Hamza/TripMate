const MONTHS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];

const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

const startOfDay = (date) => {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
};

export function formatLongDate(date) {
  return `${capitalize(WEEKDAYS[date.getDay()])} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

export function formatTripRange(startDate, endDate) {
  if (startDate.getMonth() === endDate.getMonth()) {
    return `${startDate.getDate()} – ${endDate.getDate()} ${MONTHS[endDate.getMonth()]}`;
  }
  return `${startDate.getDate()} ${MONTHS[startDate.getMonth()]} – ${endDate.getDate()} ${MONTHS[endDate.getMonth()]}`;
}

export function daysUntil(date, now = new Date()) {
  return Math.ceil((startOfDay(date) - startOfDay(now)) / 86400000);
}

export function formatCountdown(days) {
  return `Dans ${days} jour${days > 1 ? 's' : ''}`;
}

export function toIsoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
