// Utilitaires partagés pour synchroniser Voyages, Itinéraire, Carte et Budget

export const DEFAULT_BUDGET_LIMIT = '5000';

export const TYPE_TO_BUDGET_CATEGORY = {
  visit: 'Activités',
  food: 'Nourriture',
  transport: 'Transport',
  hotel: 'Hôtel',
  leisure: 'Activités',
};

export const ACTIVITY_TYPES = [
  { id: 'visit', label: 'Visite', icon: 'camera-outline', color: '#3B82F6' },
  { id: 'food', label: 'Resto', icon: 'restaurant-outline', color: '#F97316' },
  { id: 'transport', label: 'Transport', icon: 'car-outline', color: '#8B5CF6' },
  { id: 'hotel', label: 'Hôtel', icon: 'bed-outline', color: '#10B981' },
  { id: 'leisure', label: 'Loisirs', icon: 'sparkles-outline', color: '#EC4899' },
];

export const BUDGET_CATEGORIES = [
  { id: 'Transport', icon: 'airplane-outline', color: '#3B82F6' },
  { id: 'Hôtel', icon: 'bed-outline', color: '#10B981' },
  { id: 'Nourriture', icon: 'restaurant-outline', color: '#F97316' },
  { id: 'Activités', icon: 'ticket-outline', color: '#8B5CF6' },
  { id: 'Autre', icon: 'ellipsis-horizontal-circle-outline', color: '#64748B' },
];

export function getActivityTypeInfo(typeId) {
  return ACTIVITY_TYPES.find((t) => t.id === typeId) || ACTIVITY_TYPES[0];
}

export function getBudgetCategoryInfo(categoryId) {
  return BUDGET_CATEGORIES.find((c) => c.id === categoryId) || BUDGET_CATEGORIES[4];
}

export function parseTripDate(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }
  if (typeof value !== 'string' || !value.trim()) return null;

  const ymdMatch = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]) - 1;
    const day = Number(ymdMatch[3]);
    const date = new Date(year, month, day);
    if (
      date.getFullYear() === year &&
      date.getMonth() === month &&
      date.getDate() === day
    ) {
      return date;
    }
    return null;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

export function toDateString(date) {
  const parsed = parseTripDate(date);
  if (!parsed) return '';
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function durationInDays(startDate, endDate) {
  const start = parseTripDate(startDate);
  const end = parseTripDate(endDate);
  if (!start || !end) return 0;
  const startUtc = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const endUtc = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  const diff = Math.floor((endUtc - startUtc) / 86400000) + 1;
  return diff > 0 ? diff : 0;
}

export function computeEndDateFromDays(startDate, dayCount) {
  const start = parseTripDate(startDate);
  if (!start) return null;
  const safeCount = Math.max(1, Number(dayCount) || 1);
  const end = new Date(start);
  end.setDate(end.getDate() + safeCount - 1);
  return end;
}

export function getDateForTripDay(startDate, dayNumber) {
  const base = parseTripDate(startDate) || new Date();
  const result = new Date(base);
  result.setDate(result.getDate() + ((Number(dayNumber) || 1) - 1));
  return result;
}

export function formatShortDate(date) {
  const parsed = parseTripDate(date);
  if (!parsed) return '';
  return parsed.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

export function formatFullDate(date) {
  const parsed = parseTripDate(date);
  if (!parsed) return '';
  return parsed.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatTripDateRange(startDate, endDate) {
  const start = parseTripDate(startDate);
  const end = parseTripDate(endDate);
  if (!start || !end) return 'Dates non renseignées';
  const options = { day: 'numeric', month: 'short', year: 'numeric' };
  return `${start.toLocaleDateString('fr-FR', options)} – ${end.toLocaleDateString('fr-FR', options)}`;
}

// Convertir "09:30 AM" ou "02:15 PM" en minutes pour trier correctement
export function parseTimeToMinutes(timeStr) {
  if (!timeStr) return 0;
  const match = String(timeStr).trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return 0;
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const period = match[3].toUpperCase();
  if (period === 'PM' && hours !== 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;
  return hours * 60 + minutes;
}

export function buildDaysFromDuration(duration, existingDays = [], activities = []) {
  const count = Math.max(1, Number(duration) || 0);
  const daySet = new Set();

  if (count > 0) {
    for (let i = 1; i <= count; i += 1) {
      daySet.add(i);
    }
  }

  if (Array.isArray(existingDays) && existingDays.length > 0 && count === 0) {
    existingDays.forEach((d) => {
      const n = Number(d);
      if (Number.isInteger(n) && n >= 1) daySet.add(n);
    });
  }

  if (Array.isArray(activities)) {
    activities.forEach((a) => {
      const n = Number(a?.day);
      if (Number.isInteger(n) && n >= 1) daySet.add(n);
    });
  }

  if (daySet.size === 0) daySet.add(1);
  return Array.from(daySet).sort((a, b) => a - b);
}

export function getTripDays(trip) {
  if (!trip) return [1, 2, 3];
  const explicitDays = Array.isArray(trip.days)
    ? trip.days.filter((d) => Number.isInteger(Number(d)) && Number(d) >= 1).map(Number)
    : [];

  if (explicitDays.length > 0) {
    return Array.from(new Set(explicitDays)).sort((a, b) => a - b);
  }

  const dur = Number(trip.duration) || durationInDays(trip.startDate, trip.endDate) || 1;
  return buildDaysFromDuration(dur, [], trip.activities);
}

export function buildSyncedExpenseFromActivity(activity, startDate, existingExpense = null) {
  const costValue = parseFloat(activity?.cost);
  if (!Number.isFinite(costValue) || costValue <= 0) {
    return null;
  }

  const budgetCategory = TYPE_TO_BUDGET_CATEGORY[activity.type] || 'Autre';
  const dayDate = getDateForTripDay(startDate, activity.day || 1);
  const formattedDate = dayDate.toLocaleDateString('fr-FR');

  return {
    id: existingExpense?.id || `act_${activity.id}`,
    activityId: activity.id,
    label: activity.title || 'Activité',
    amount: costValue,
    category: budgetCategory,
    date: formattedDate,
    day: activity.day || 1,
    fromItinerary: true,
  };
}

export function syncExpensesWithActivities(activities, currentExpenses, startDate) {
  const safeActivities = Array.isArray(activities) ? activities : [];
  const safeExpenses = Array.isArray(currentExpenses) ? currentExpenses : [];

  const manualExpenses = safeExpenses.filter((e) => !e.fromItinerary && !e.activityId);
  const existingByActivityId = new Map();
  safeExpenses.forEach((e) => {
    if (e.activityId) existingByActivityId.set(e.activityId, e);
  });

  const syncedItineraryExpenses = [];
  safeActivities.forEach((activity) => {
    const existing = existingByActivityId.get(activity.id) || null;
    const expense = buildSyncedExpenseFromActivity(activity, startDate, existing);
    if (expense) {
      syncedItineraryExpenses.push(expense);
    }
  });

  return [...syncedItineraryExpenses, ...manualExpenses];
}

export function getTripBudgetLimitString(trip) {
  if (!trip) return '';
  const raw = trip.budgetLimit ?? trip.budget;
  if (raw === null || raw === undefined) return '';
  return String(raw);
}

export function getTripBudgetNumber(trip) {
  const str = getTripBudgetLimitString(trip).trim().replace(',', '.');
  if (!str) return 0;
  const parsed = parseFloat(str);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function getTripTotalSpent(trip) {
  if (!trip || !Array.isArray(trip.expenses)) return 0;
  return trip.expenses.reduce((sum, item) => {
    const amount = parseFloat(item?.amount);
    return sum + (Number.isFinite(amount) ? amount : 0);
  }, 0);
}

function parseValidCoordinates(latRaw, lngRaw) {
  if (
    latRaw === null ||
    latRaw === undefined ||
    latRaw === '' ||
    lngRaw === null ||
    lngRaw === undefined ||
    lngRaw === ''
  ) {
    return null;
  }
  const latitude = Number(latRaw);
  const longitude = Number(lngRaw);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (latitude === 0 && longitude === 0) return null;
  return { latitude, longitude };
}

export function extractTripMapPoints({ destinations = [], activities = [], selectedDay = null } = {}) {
  const points = [];
  const safeDestinations = Array.isArray(destinations) ? destinations : [];
  const safeActivities = Array.isArray(activities) ? activities : [];

  safeDestinations.forEach((dest, index) => {
    const coords = parseValidCoordinates(dest?.latitude, dest?.longitude);
    if (coords) {
      points.push({
        id: `dest_${dest.id || index}`,
        kind: 'destination',
        order: index + 1,
        title: dest.name || dest.city || dest.place || `Étape ${index + 1}`,
        subtitle: dest.country || dest.displayName || 'Destination',
        latitude: coords.latitude,
        longitude: coords.longitude,
        color: '#0F7A6C',
      });
    }
  });

  safeActivities.forEach((act, index) => {
    if (selectedDay !== null && act.day !== selectedDay) return;
    const coords = parseValidCoordinates(act?.latitude, act?.longitude);
    if (coords) {
      const typeInfo = getActivityTypeInfo(act.type);
      points.push({
        id: `act_${act.id || index}`,
        kind: 'activity',
        day: act.day,
        title: act.title || 'Activité',
        subtitle: [
          act.day ? `Jour ${act.day}` : null,
          act.time || null,
          act.location || null,
        ]
          .filter(Boolean)
          .join(' • '),
        latitude: coords.latitude,
        longitude: coords.longitude,
        color: typeInfo.color,
      });
    }
  });

  return points;
}

export function getDestinationLabel(destination) {
  if (!destination) return '';
  return (
    destination.name ||
    destination.city ||
    destination.place ||
    destination.displayName ||
    ''
  ).trim();
}

export function getDefaultZoneForDay(destinations = [], days = [1], dayNumber = 1) {
  const safeDestinations = Array.isArray(destinations)
    ? destinations.map(getDestinationLabel).filter(Boolean)
    : [];
  if (safeDestinations.length === 0) return '';

  const safeDays = Array.isArray(days) && days.length > 0 ? days : [1];
  const dayIndex = safeDays.indexOf(Number(dayNumber));
  const position = dayIndex >= 0 ? dayIndex : Math.max(0, Number(dayNumber) - 1);
  const destIndex = Math.min(
    safeDestinations.length - 1,
    Math.floor((position / safeDays.length) * safeDestinations.length)
  );
  return safeDestinations[destIndex] || safeDestinations[0] || '';
}

export function getZoneForDay({
  dayZones = {},
  destinations = [],
  days = [1],
  activities = [],
  dayNumber = 1,
} = {}) {
  const key = String(dayNumber);
  const explicit =
    dayZones && typeof dayZones === 'object'
      ? (dayZones[key] ?? dayZones[dayNumber])
      : null;
  if (typeof explicit === 'string' && explicit.trim()) {
    return explicit.trim();
  }

  const defaultDestZone = getDefaultZoneForDay(destinations, days, dayNumber);
  if (defaultDestZone) return defaultDestZone;

  const dayActivityWithLocation = (Array.isArray(activities) ? activities : []).find(
    (act) => act.day === Number(dayNumber) && typeof act.location === 'string' && act.location.trim()
  );
  if (dayActivityWithLocation) {
    return dayActivityWithLocation.location.split(',')[0].trim();
  }

  return '';
}

export function buildDefaultDayZones(destinations = [], days = [1], existingDayZones = {}) {
  const safeDays = Array.isArray(days) && days.length > 0 ? days : [1];
  const result = {};
  safeDays.forEach((day) => {
    const key = String(day);
    const existing =
      existingDayZones && typeof existingDayZones === 'object'
        ? existingDayZones[key] ?? existingDayZones[day]
        : '';
    const value =
      typeof existing === 'string' && existing.trim()
        ? existing.trim()
        : getDefaultZoneForDay(destinations, safeDays, day);
    if (value) {
      result[key] = value;
    }
  });
  return result;
}

export function normalizeTrip(trip) {
  if (!trip) return null;
  const activities = Array.isArray(trip.activities) ? trip.activities : [];
  const expenses = Array.isArray(trip.expenses) ? trip.expenses : [];
  const destinations = Array.isArray(trip.destinations) ? trip.destinations : [];
  const days = getTripDays({ ...trip, activities });
  const dayZones =
    trip.dayZones && typeof trip.dayZones === 'object' ? { ...trip.dayZones } : {};

  return {
    ...trip,
    destinations,
    activities,
    expenses,
    days,
    dayZones,
    budgetLimit: getTripBudgetLimitString(trip),
  };
}
