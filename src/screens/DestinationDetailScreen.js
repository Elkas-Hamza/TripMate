import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { doc, onSnapshot } from 'firebase/firestore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DestinationImage from '../components/DestinationImage';
import IconButton from '../components/IconButton';
import FavoriteButton from '../components/FavoriteButton';
import DayRouteMap from '../components/trips/DayRouteMap';
import ThemeToggleButton from '../components/ThemeToggleButton';
import AddToTripSheet from '../components/trips/AddToTripSheet';
import CreateTripScreen from './trips/CreateTripScreen';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
import { useHomeTrips } from '../hooks/useHomeTrips';
import { getFirebaseDb } from '../services/firebase';
import {
  enrollInTrip,
  leaveTrip,
  subscribeUserEnrollments,
} from '../services/firestore/trips';
import { isTripPastDue } from '../utils/trips';
import { fetchTripWeather } from '../services/weather';
import { useTheme } from '../theme/ThemeContext';
import {
  BUDGET_CATEGORIES,
  durationInDays,
  formatTripDateRange,
  getActivityTypeInfo,
  getBudgetCategoryInfo,
  getDateForTripDay,
  getTripBudgetNumber,
  getTripDays,
  getTripTotalSpent,
  parseTimeToMinutes,
} from '../utils/tripPlanning';

const WEEKDAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const EMPTY_ROUTE = [];

function weatherIcon(code) {
  if (code == null) return 'cloudy-outline';
  if (code === 0) return 'sunny-outline';
  if (code <= 3) return 'partly-sunny-outline';
  if (code >= 45 && code <= 48) return 'cloudy-outline';
  if (code >= 51 && code <= 67) return 'rainy-outline';
  if (code >= 71 && code <= 77) return 'snow-outline';
  if (code >= 95) return 'thunderstorm-outline';
  return 'partly-sunny-outline';
}

function normalizeLabel(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('fr');
}

function getStopLabel(stop, index) {
  return stop?.name || stop?.city || stop?.place || `Étape ${index + 1}`;
}

function toCoordinate(value) {
  if (value === null || value === undefined || value === '') return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function getActivityCoordinates(activity) {
  const latitude = toCoordinate(activity?.latitude);
  const longitude = toCoordinate(activity?.longitude);
  if (latitude === null || longitude === null) return null;
  if (latitude === 0 && longitude === 0) return null;
  return { latitude, longitude };
}

function formatDayRange(dayNumbers) {
  const days = [
    ...new Set(
      dayNumbers
        .map(Number)
        .filter((day) => Number.isInteger(day) && day > 0)
    ),
  ].sort((first, second) => first - second);

  if (days.length === 0) return null;

  const groups = [];
  let rangeStart = days[0];
  let previous = days[0];

  for (let index = 1; index < days.length; index += 1) {
    if (days[index] === previous + 1) {
      previous = days[index];
    } else {
      groups.push([rangeStart, previous]);
      rangeStart = days[index];
      previous = days[index];
    }
  }
  groups.push([rangeStart, previous]);

  return groups
    .map(([start, end]) => (start === end ? `Jour ${start}` : `Jours ${start}–${end}`))
    .join(', ');
}

function buildTripPlan(trip, stops, dayZones) {
  const zoneEntries = dayZones && typeof dayZones === 'object' ? Object.entries(dayZones) : [];

  return stops.map((stop, index) => {
    const label = getStopLabel(stop, index);
    const normalizedLabel = normalizeLabel(label);
    const stopDays = zoneEntries
      .filter(([, zone]) => {
        const normalizedZone = normalizeLabel(zone);
        return (
          normalizedZone &&
          (normalizedZone === normalizedLabel ||
            normalizedZone.includes(normalizedLabel) ||
            normalizedLabel.includes(normalizedZone))
        );
      })
      .map(([day]) => day);

    return {
      kind: 'stop',
      id: stop?.id || `stop-${index}`,
      stepNumber: index + 1,
      day: formatDayRange(stopDays) || `Étape ${index + 1}`,
      title: label,
      detail: stop?.country || 'Étape du voyage',
    };
  });
}

function buildTripItinerary(trip) {
  const days = getTripDays(trip);
  const activities = Array.isArray(trip.activities) ? trip.activities : [];
  const dayZones = trip.dayZones && typeof trip.dayZones === 'object' ? trip.dayZones : {};

  return days.map((day) => {
    const zone = dayZones[day] || dayZones[String(day)] || '';
    const dateLabel = trip.startDate
      ? getDateForTripDay(trip.startDate, day).toLocaleDateString('fr-FR', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        })
      : '';

    const dayActivities = activities
      .filter((activity) => Number(activity?.day) === day)
      .sort(
        (first, second) =>
          parseTimeToMinutes(first?.time) - parseTimeToMinutes(second?.time)
      )
      .map((activity, index) => {
        const typeInfo = getActivityTypeInfo(activity?.type);
        const cost = Number(activity?.cost);
        const coordinates = getActivityCoordinates(activity);
        return {
          id: activity?.id || `${day}-${index}`,
          time: activity?.time || '',
          title: activity?.title || 'Activité',
          location: activity?.location || '',
          icon: typeInfo?.icon || 'sparkles-outline',
          typeLabel: typeInfo?.label || 'Activité',
          typeColor: typeInfo?.color || '#3B82F6',
          cost: Number.isFinite(cost) && cost > 0 ? cost : null,
          latitude: coordinates?.latitude ?? null,
          longitude: coordinates?.longitude ?? null,
        };
      });

    const route = [];
    const seenCoords = new Set();
    const addRoutePoint = (point) => {
      if (!Number.isFinite(point.latitude) || !Number.isFinite(point.longitude)) return;
      const key = `${point.latitude.toFixed(5)}|${point.longitude.toFixed(5)}`;
      if (seenCoords.has(key)) return;
      seenCoords.add(key);
      route.push({ ...point, order: route.length + 1 });
    };

    dayActivities.forEach((activity) => {
      addRoutePoint({
        kind: 'activity',
        id: `day-${day}-activity-${activity.id}`,
        title: activity.title,
        subtitle: [activity.time, activity.location].filter(Boolean).join(' · '),
        latitude: activity.latitude,
        longitude: activity.longitude,
        color: activity.typeColor,
      });
    });

    return {
      day,
      dateLabel,
      zone,
      activities: dayActivities,
      route,
    };
  });
}

function mapTripToDestination(trip) {
  const stops = Array.isArray(trip.destinations) ? trip.destinations : [];
  const activities = Array.isArray(trip.activities) ? trip.activities : [];
  const firstStop = stops[0] || {};
  const stopNames = stops.map(getStopLabel).filter(Boolean);
  const dateRange = formatTripDateRange(trip.startDate, trip.endDate);
  const explicitDays = Array.isArray(trip.days) ? trip.days.length : 0;
  const totalDays =
    Number(trip.duration) ||
    explicitDays ||
    durationInDays(trip.startDate, trip.endDate) ||
    1;
  const plan = buildTripPlan(trip, stops, trip.dayZones);
  const itineraryDays = buildTripItinerary(trip);
  const budgetLimit = getTripBudgetNumber(trip);
  const totalSpent = getTripTotalSpent(trip);
  const budgetText =
    trip.budgetLimit !== undefined && trip.budgetLimit !== null
      ? String(trip.budgetLimit).trim()
      : '';

  const facts = [];
  if (dateRange && dateRange !== 'Dates non renseignées') {
    facts.push({ label: 'DATES', value: dateRange });
  }
  if (budgetLimit > 0) {
    facts.push({
      label: 'BUDGET',
      value: `${totalSpent.toFixed(0)} / ${budgetLimit.toFixed(0)} DH dépensés`,
    });
  } else if (budgetText) {
    facts.push({ label: 'BUDGET INDICATIF', value: `${budgetText} DH` });
  } else if (totalSpent > 0) {
    facts.push({ label: 'DÉPENSES', value: `${totalSpent.toFixed(0)} DH` });
  }
  facts.push({
    label: 'ACTIVITÉS',
    value: `${activities.length} activité${activities.length === 1 ? '' : 's'}`,
  });

  const rawExpenses = Array.isArray(trip.expenses) ? trip.expenses : [];
  const fallbackCategory = BUDGET_CATEGORIES[BUDGET_CATEGORIES.length - 1];
  const categoryTotals = new Map();

  rawExpenses.forEach((expense) => {
    const rawAmount = expense?.amount;
    const amount =
      typeof rawAmount === 'number'
        ? rawAmount
        : parseFloat(String(rawAmount ?? '').replace(',', '.'));
    if (!Number.isFinite(amount) || amount <= 0) return;

    const knownCategory = BUDGET_CATEGORIES.find((item) => item.id === expense?.category);
    const customCategory = String(expense?.category || '').trim();
    const info = knownCategory || getBudgetCategoryInfo(customCategory);
    const categoryId = knownCategory
      ? knownCategory.id
      : customCategory || fallbackCategory.id;
    const key = knownCategory || !customCategory ? categoryId : `other:${categoryId}`;
    const current = categoryTotals.get(key) || {
      id: categoryId,
      icon: info.icon,
      color: info.color,
      amount: 0,
      count: 0,
    };
    current.amount += amount;
    current.count += 1;
    categoryTotals.set(key, current);
  });

  const budgetCategories = Array.from(categoryTotals.values())
    .map((category) => ({
      ...category,
      ratio: totalSpent > 0 ? category.amount / totalSpent : 0,
    }))
    .sort((first, second) => second.amount - first.amount);

  const coordStop =
    stops.find((stop) => {
      const lat = toCoordinate(stop?.latitude);
      const lng = toCoordinate(stop?.longitude);
      return lat !== null && lng !== null && !(lat === 0 && lng === 0);
    }) || null;

  return {
    id: trip.id,
    isTrip: true,
    budgetCategories,
    budgetLimit,
    totalSpent,
    budgetProgress: budgetLimit > 0 ? Math.min(totalSpent / budgetLimit, 1) : 0,
    name: trip.title || 'Voyage sans titre',
    subtitle:
      [stopNames.length > 0 ? stopNames.join(' · ') : 'Aucune étape', dateRange]
        .filter(Boolean)
        .join(' · ') || 'Informations du voyage indisponibles',
    description:
      trip.description ||
      `Programme indicatif sur ${totalDays} jour${totalDays === 1 ? '' : 's'} avec ${stops.length} étape${stops.length === 1 ? '' : 's'}${activities.length > 0 ? ` et ${activities.length} activité${activities.length === 1 ? '' : 's'}` : ''}.`,
    image: firstStop.image || stops.find((stop) => stop?.image)?.image || null,
    latitude: coordStop ? toCoordinate(coordStop.latitude) : null,
    longitude: coordStop ? toCoordinate(coordStop.longitude) : null,
    recommendedDays: totalDays,
    durationBadge: `${totalDays} jour${totalDays === 1 ? '' : 's'} de voyage`,
    activitiesCount: activities.length,
    visibilityLabel: trip.isPublic ? 'Voyage public' : 'Voyage privé',
    visibilityIcon: trip.isPublic ? 'globe-outline' : 'lock-closed-outline',
    plan,
    facts,
    itineraryDays,
    infoItems: [
      {
        label: 'DURÉE',
        value: `${totalDays} jour${totalDays === 1 ? '' : 's'}`,
      },
      {
        label: 'villes a visiter',
        value: String(stops.length),
      },
      {
        label: 'BUDGET',
        value: budgetLimit > 0 ? `${budgetLimit.toFixed(0)} DH` : budgetText ? `${budgetText} DH` : 'Non défini',
      },
    ],
  };
}

function mapDestinationToView(destination) {
  const plan = Array.isArray(destination.plan) ? destination.plan : [];
  const facts = [];
  if (destination.bestSeason) {
    facts.push({ label: 'PÉRIODE IDÉALE', value: destination.bestSeason });
  }
  if (destination.budget) {
    facts.push({ label: 'BUDGET INDICATIF', value: destination.budget });
  }

  return {
    ...destination,
    name: destination.name || destination.city || destination.place || 'Destination',
    subtitle:
      [
        destination.countryCode
          ? `${destination.country || 'Pays'} (${destination.countryCode})`
          : destination.country,
        destination.region,
      ]
        .filter(Boolean)
        .join(' · ') || 'Informations de localisation indisponibles',
    description:
      destination.description || 'Aucune description disponible pour cette destination.',
    recommendedDays: destination.recommendedDays,
    durationBadge: destination.recommendedDays
      ? `${destination.recommendedDays} jour${destination.recommendedDays === 1 ? '' : 's'} conseillé${destination.recommendedDays === 1 ? '' : 's'}`
      : null,
    isTrip: false,
    plan,
    facts,
    itineraryDays: [],
    budgetCategories: [],
    budgetLimit: 0,
    totalSpent: 0,
    budgetProgress: 0,
    infoItems: [
      { label: 'CAPITALE', value: destination.capital || 'Non renseignée' },
      { label: 'LANGUE', value: destination.language || 'Non renseignée' },
      { label: 'MONNAIE', value: destination.currency || 'Non renseignée' },
    ],
  };
}

export default function DestinationDetailScreen({ navigation, route }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { user } = useAuth();
  const { trips: userTrips } = useHomeTrips();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [enrolledTripIds, setEnrolledTripIds] = useState([]);
  const [joiningTrip, setJoiningTrip] = useState(false);
  const [editingTrip, setEditingTrip] = useState(false);
  const slideWidth = Math.max(windowWidth - 40, 240);
  const itineraryScrollRef = useRef(null);
  const [daySlider, setDaySlider] = useState({ key: null, index: 0 });
  const isTripLike = (value) =>
    Boolean(
      value &&
        (value.ownerId ||
          value.startDate ||
          Array.isArray(value.days) ||
          Array.isArray(value.dayZones))
    );
  const initialTrip = [route.params?.trip, route.params?.destination].find(isTripLike) || null;
  const tripId =
    route.params?.tripId ||
    initialTrip?.id ||
    route.params?.id ||
    (!route.params?.destination ? route.params?.destinationId : null) ||
    null;
  const passedDestination = tripId ? null : route.params?.destination || null;

  const [trip, setTrip] = useState(initialTrip);
  const [loading, setLoading] = useState(Boolean(tripId && !initialTrip));
  const [weatherState, setWeatherState] = useState({ key: null, data: null });
  const dates = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 4);
    return { start, end };
  }, []);

  useEffect(() => {
    if (!tripId) return undefined;

    let active = true;
    const unsubscribe = onSnapshot(
      doc(getFirebaseDb(), 'trips', tripId),
      (tripDocument) => {
        if (!active) return;
        setTrip(
          tripDocument.exists()
            ? { ...tripDocument.data(), id: tripDocument.id }
            : null
        );
        setLoading(false);
      },
      (error) => {
        if (!active) return;
        console.warn('Chargement du voyage impossible', error);
        setLoading(false);
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [tripId]);

  useEffect(() => {
    if (!user?.id) return undefined;
    return subscribeUserEnrollments(
      user.id,
      setEnrolledTripIds,
      (error) => console.warn('Chargement des inscriptions impossible', error)
    );
  }, [user?.id]);

  const destination = useMemo(() => {
    if (tripId) return trip ? mapTripToDestination(trip) : null;
    return passedDestination ? mapDestinationToView(passedDestination) : null;
  }, [passedDestination, trip, tripId]);

  const hasCoordinates =
    Number.isFinite(destination?.latitude) && Number.isFinite(destination?.longitude);
  const forecastKey =
    destination && hasCoordinates
      ? `${destination.latitude}|${destination.longitude}|${dates.start.getTime()}|${dates.end.getTime()}`
      : null;

  useEffect(() => {
    if (!destination || !hasCoordinates || !forecastKey) return undefined;

    let active = true;
    fetchTripWeather({
      latitude: destination.latitude,
      longitude: destination.longitude,
      startDate: dates.start,
      endDate: dates.end,
    })
      .then((result) => {
        if (active) setWeatherState({ key: forecastKey, data: result });
      })
      .catch((error) => {
        console.warn('Open-Meteo indisponible', error);
        if (active) setWeatherState({ key: forecastKey, data: null });
      });
    return () => {
      active = false;
    };
  }, [destination, dates, hasCoordinates, forecastKey]);

  const weather = weatherState.key === forecastKey ? weatherState.data : null;
  const weatherLoading = Boolean(hasCoordinates) && weatherState.key !== forecastKey;
  const itineraryDays = destination?.itineraryDays || [];
  const activeDayIndex =
    daySlider.key === destination?.id && itineraryDays.length > 0
      ? Math.max(0, Math.min(daySlider.index, itineraryDays.length - 1))
      : 0;
  const activeDay = itineraryDays[activeDayIndex] || null;
  const activeRoute = activeDay?.route || EMPTY_ROUTE;
  const routeKey = activeRoute
    .map((point) => `${point.latitude.toFixed(5)},${point.longitude.toFixed(5)}`)
    .join('|');

  if (!destination) {
    return (
      <View style={[styles.screen, styles.missing, { backgroundColor: theme.background }]}>
        <IconButton name="arrow-back" onPress={() => navigation.goBack()} />
        {loading ? (
          <ActivityIndicator color={theme.accent} style={styles.missingLoader} />
        ) : (
          <Text style={[styles.missingText, { color: theme.text }]}>
            {tripId ? 'Voyage introuvable' : 'Destination introuvable'}
          </Text>
        )}
      </View>
    );
  }

  const forecast = weather?.forecast?.length ? weather.forecast.slice(0, 5) : [];
  const plan = destination.plan;
  const hasPlanDetails =
    plan.length > 0 ||
    Boolean(destination.recommendedDays) ||
    destination.facts.length > 0;
  const hasBudgetDetails =
    destination.budgetCategories.length > 0 || destination.budgetLimit > 0;
  const remainingBudget = destination.budgetLimit - destination.totalSpent;
  const goToDay = (index) => {
    if (itineraryDays.length === 0) return;
    const nextIndex = Math.max(0, Math.min(index, itineraryDays.length - 1));
    setDaySlider({ key: destination.id, index: nextIndex });
    itineraryScrollRef.current?.scrollTo({ x: nextIndex * slideWidth, animated: true });
  };

  const handleDayScroll = (event) => {
    if (itineraryDays.length === 0) return;
    const rawIndex = Math.round(event.nativeEvent.contentOffset.x / slideWidth);
    const nextIndex = Math.max(0, Math.min(rawIndex, itineraryDays.length - 1));
    setDaySlider((current) =>
      current.key === destination.id && current.index === nextIndex
        ? current
        : { key: destination.id, index: nextIndex }
    );
  };

  const isTripView = Boolean(tripId);
  const isTripOwner = Boolean(isTripView && user?.id && trip?.ownerId === user.id);
  const isEnrolled = Boolean(isTripView && tripId && enrolledTripIds.includes(tripId));
  const isTripPast = Boolean(isTripView && isTripPastDue(trip));

  const handleJoinTrip = async () => {
    if (!tripId || !user?.id || joiningTrip || isEnrolled || isTripOwner) return;
    setJoiningTrip(true);
    try {
      await enrollInTrip(user.id, tripId);
      setEnrolledTripIds((current) =>
        current.includes(tripId) ? current : [...current, tripId]
      );
      Alert.alert('Voyage', 'Vous êtes inscrit à ce voyage.');
    } catch (error) {
      console.warn('Inscription au voyage impossible', error);
      const conflictingTrip = error?.conflictingTrip;
      const buttons = [{ text: 'Fermer', style: 'cancel' }];
      if (error?.code === 'TRIP_DATE_OVERLAP' && conflictingTrip?.id) {
        buttons.push({
          text: 'Voir le voyage',
          onPress: () =>
            navigation.push('DestinationDetail', {
              tripId: conflictingTrip.id,
              trip: conflictingTrip,
            }),
        });
      }
      Alert.alert(
        'Inscription impossible',
        error?.message || 'Réessayez plus tard.',
        buttons
      );
    } finally {
      setJoiningTrip(false);
    }
  };

  const handleLeaveTrip = async () => {
    if (!tripId || !user?.id || joiningTrip) return;
    setJoiningTrip(true);
    try {
      await leaveTrip(user.id, tripId);
      setEnrolledTripIds((current) => current.filter((id) => id !== tripId));
    } catch (error) {
      console.warn('Annulation de l’inscription impossible', error);
      Alert.alert(
        'Annulation impossible',
        'Réessayez plus tard.'
      );
    } finally {
      setJoiningTrip(false);
    }
  };

  const confirmLeaveTrip = () => {
    if (!isEnrolled || joiningTrip) return;
    Alert.alert(
      'Annuler l’inscription',
      'Voulez-vous vraiment quitter ce voyage ?',
      [
        { text: 'Non', style: 'cancel' },
        {
          text: 'Annuler l’inscription',
          style: 'destructive',
          onPress: handleLeaveTrip,
        },
      ]
    );
  };

  if (editingTrip && trip) {
    return (
      <CreateTripScreen
        key={trip.id || 'edit-trip'}
        initialTrip={trip}
        onBack={() => setEditingTrip(false)}
        onUpdated={() => setEditingTrip(false)}
      />
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <View style={styles.hero}>
          <DestinationImage source={destination.image} />
          <View style={styles.heroShade} />
          <View style={[styles.heroHeader, { paddingTop: insets.top + 8 }]}>
            <IconButton name="arrow-back" onPress={() => navigation.goBack()} />
            <View style={styles.heroActions}>
              {isTripOwner ? (
                <IconButton
                  name="create-outline"
                  onPress={() => setEditingTrip(true)}
                />
              ) : null}
              <ThemeToggleButton />
              <FavoriteButton
                active={isFavorite(destination.id)}
                onPress={() => toggleFavorite(destination.id)}
              />
            </View>
          </View>
          <View style={styles.heroFooter}>
            <Text style={styles.heroTitle}>{destination.name}</Text>
            <Text style={styles.heroCountry}>{destination.subtitle}</Text>
          </View>
        </View>

        <View style={[styles.infoCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {destination.infoItems.map((item, index) => (
            <React.Fragment key={item.label}>
              {index > 0 ? (
                <View style={[styles.infoDivider, { backgroundColor: theme.border }]} />
              ) : null}
              <View style={styles.infoItem}>
                <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>{item.label}</Text>
                <Text style={[styles.infoValue, { color: theme.text }]} numberOfLines={1}>
                  {item.value}
                </Text>
              </View>
            </React.Fragment>
          ))}
        </View>

        <View style={styles.content}>
          <View style={styles.weatherHeader}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>PRÉVISIONS MÉTÉO</Text>
            <Text style={[styles.provider, { color: theme.textSecondary }]}>Open-Meteo</Text>
          </View>
          <View style={[styles.weatherCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            {weatherLoading ? (
              <View style={styles.weatherState}>
                <Text style={[styles.weatherStateText, { color: theme.textSecondary }]}>Chargement météo...</Text>
              </View>
            ) : !hasCoordinates ? (
              <View style={styles.weatherState}>
                <Text style={[styles.weatherStateText, { color: theme.textSecondary }]}>
                  Prévisions indisponibles pour cette destination
                </Text>
              </View>
            ) : forecast.length ? (
              forecast.map((day, index) => {
                const date = new Date(`${day.date}T12:00:00`);
                return (
                  <View key={day.date}>
                    {index > 0 ? <View style={[styles.weatherDivider, { backgroundColor: theme.border }]} /> : null}
                    <View style={styles.weatherRow}>
                      <Text style={[styles.dayName, { color: theme.text }]}>
                        {index === 0 ? 'Aujourd’hui' : WEEKDAYS[date.getDay()]}
                      </Text>
                      <Ionicons name={weatherIcon(day.weatherCode)} size={22} color={theme.accent} />
                      <View style={styles.temperature}>
                        <Text style={[styles.minTemp, { color: theme.textSecondary }]}>
                          {day.min}°
                        </Text>
                        <Text style={[styles.maxTemp, { color: theme.text }]}>
                          {day.max}°
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })
            ) : (
              <View style={styles.weatherState}>
                <Ionicons name="cloud-offline-outline" size={30} color={theme.textSecondary} />
                <Text style={[styles.weatherStateText, { color: theme.textSecondary }]}>
                  Prévisions indisponibles
                </Text>
              </View>
            )}
          </View>

          <Text style={[styles.sectionTitle, { color: theme.text, marginTop: 20 }]}>À PROPOS</Text>
          <View style={[styles.descriptionCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.description, { color: theme.textSecondary }]}>
              {destination.description}
            </Text>

            {hasPlanDetails ? (
              <>
                <View style={[styles.planDivider, { backgroundColor: theme.border }]} />

                <View style={styles.planBadges}>
                  {destination.durationBadge ? (
                    <View style={[styles.planBadge, { backgroundColor: theme.accentSoft }]}>
                      <Ionicons name="calendar-outline" size={15} color={theme.accentSoftText} />
                      <Text style={[styles.planBadgeText, { color: theme.accentSoftText }]}>
                        {destination.durationBadge}
                      </Text>
                    </View>
                  ) : null}
                  {plan.length > 0 ? (
                    <View style={[styles.planBadge, { backgroundColor: theme.accentSoft }]}>
                      <Ionicons name="location-outline" size={15} color={theme.accentSoftText} />
                      <Text style={[styles.planBadgeText, { color: theme.accentSoftText }]}>
                        {plan.length} ville{plan.length === 1 ? '' : 's'}
                      </Text>
                    </View>
                  ) : null}
                  {destination.isTrip && destination.activitiesCount > 0 ? (
                    <View style={[styles.planBadge, { backgroundColor: theme.accentSoft }]}>
                      <Ionicons name="ticket-outline" size={15} color={theme.accentSoftText} />
                      <Text style={[styles.planBadgeText, { color: theme.accentSoftText }]}>
                        {destination.activitiesCount} activité{destination.activitiesCount === 1 ? '' : 's'}
                      </Text>
                    </View>
                  ) : null}
                  {destination.isTrip ? (
                    <View style={[styles.planBadge, { backgroundColor: theme.surfaceAlt }]}>
                      <Ionicons
                        name={destination.visibilityIcon}
                        size={15}
                        color={theme.textSecondary}
                      />
                      <Text style={[styles.planBadgeText, { color: theme.textSecondary }]}>
                        {destination.visibilityLabel}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {destination.facts.length > 0 ? (
                  <View style={[styles.planFacts, { backgroundColor: theme.surfaceAlt }]}>
                    {destination.facts.map((fact) => (
                      <View key={fact.label} style={styles.planFact}>
                        <Text style={[styles.planFactLabel, { color: theme.textSecondary }]}>
                          {fact.label}
                        </Text>
                        <Text style={[styles.planFactValue, { color: theme.text }]}>
                          {fact.value}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {plan.length > 0 ? (
                  <>
                    <Text style={[styles.planSectionLabel, { color: theme.textSecondary }]}>
                      PLAN INDICATIF
                    </Text>
                    <View style={styles.planList}>
                      {plan.map((item, index) => {
                        const isActivity = item.kind === 'activity';
                        const accentColor = isActivity ? item.color : theme.accent;
                        const label = isActivity
                          ? [item.typeLabel, item.day].filter(Boolean).join(' · ')
                          : ['ÉTAPE', item.day].filter(Boolean).join(' · ');
                        return (
                          <View
                            key={`${item.kind}-${item.id}-${index}`}
                            style={[
                              styles.planStop,
                              index > 0 && styles.planStopSpaced,
                              isActivity && [
                                styles.planActivityItem,
                                { backgroundColor: theme.surfaceAlt },
                              ],
                            ]}
                          >
                            <View
                              style={[
                                styles.planNumber,
                                isActivity
                                  ? { backgroundColor: `${item.color}20` }
                                  : { backgroundColor: accentColor },
                              ]}
                            >
                              {isActivity ? (
                                <Ionicons name={item.icon} size={14} color={item.color} />
                              ) : (
                                <Text
                                  style={[
                                    styles.planNumberText,
                                    { color: theme.accentText },
                                  ]}
                                >
                                  {item.stepNumber}
                                </Text>
                              )}
                            </View>
                            <View style={styles.planStopContent}>
                              {label ? (
                                <Text
                                  style={[
                                    styles.planDay,
                                    { color: isActivity ? item.color : theme.accentSoftText },
                                  ]}
                                >
                                  {label.toUpperCase()}
                                </Text>
                              ) : null}
                              <Text style={[styles.planStopTitle, { color: theme.text }]}>
                                {item.title}
                              </Text>
                              {item.detail ? (
                                <Text
                                  style={[
                                    styles.planStopDetail,
                                    { color: theme.textSecondary },
                                  ]}
                                >
                                  {item.detail}
                                </Text>
                              ) : null}
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  </>
                ) : null}
              </>
            ) : null}
          </View>

          {destination.isTrip && hasBudgetDetails ? (
            <>
              <Text style={[styles.sectionTitle, { color: theme.text, marginTop: 20 }]}>
                BUDGET PAR CATÉGORIE
              </Text>
              <View
                style={[
                  styles.budgetCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <View style={styles.budgetSummary}>
                  <View style={styles.budgetSummaryItem}>
                    <Text style={[styles.budgetSummaryLabel, { color: theme.textSecondary }]}>
                      DÉPENSÉ
                    </Text>
                    <Text style={[styles.budgetSummaryValue, { color: theme.text }]}>
                      {destination.totalSpent.toFixed(0)} DH
                    </Text>
                  </View>
                  <View style={styles.budgetSummaryItem}>
                    <Text style={[styles.budgetSummaryLabel, { color: theme.textSecondary }]}>
                      BUDGET
                    </Text>
                    <Text style={[styles.budgetSummaryValue, { color: theme.text }]}>
                      {destination.budgetLimit > 0
                        ? `${destination.budgetLimit.toFixed(0)} DH`
                        : 'Non défini'}
                    </Text>
                  </View>
                  {destination.budgetLimit > 0 ? (
                    <View style={styles.budgetSummaryItem}>
                      <Text style={[styles.budgetSummaryLabel, { color: theme.textSecondary }]}>
                        {remainingBudget >= 0 ? 'RESTANT' : 'DÉPASSEMENT'}
                      </Text>
                      <Text
                        style={[
                          styles.budgetSummaryValue,
                          { color: remainingBudget >= 0 ? theme.text : theme.danger },
                        ]}
                      >
                        {Math.abs(remainingBudget).toFixed(0)} DH
                      </Text>
                    </View>
                  ) : null}
                </View>

                {destination.budgetLimit > 0 ? (
                  <View
                    style={[
                      styles.budgetProgressTrack,
                      { backgroundColor: theme.surfaceAlt },
                    ]}
                  >
                    <View
                      style={[
                        styles.budgetProgressFill,
                        {
                          width: `${Math.round(destination.budgetProgress * 100)}%`,
                          backgroundColor:
                            destination.totalSpent > destination.budgetLimit
                              ? theme.danger
                              : theme.accent,
                        },
                      ]}
                    />
                  </View>
                ) : null}

                {destination.budgetCategories.length > 0 ? (
                  <View style={styles.budgetCategoryList}>
                    {destination.budgetCategories.map((category, index) => (
                      <View key={`${category.id}-${index}`}>
                        {index > 0 ? (
                          <View
                            style={[
                              styles.weatherDivider,
                              { backgroundColor: theme.border },
                            ]}
                          />
                        ) : null}
                        <View style={styles.budgetCategoryRow}>
                          <View
                            style={[
                              styles.budgetCategoryIcon,
                              { backgroundColor: theme.surfaceAlt },
                            ]}
                          >
                            <Ionicons
                              name={category.icon}
                              size={18}
                              color={category.color}
                            />
                          </View>
                          <View style={styles.budgetCategoryContent}>
                            <View style={styles.budgetCategoryTop}>
                              <Text
                                style={[styles.budgetCategoryName, { color: theme.text }]}
                                numberOfLines={1}
                              >
                                {category.id}
                              </Text>
                              <Text
                                style={[
                                  styles.budgetCategoryAmount,
                                  { color: theme.text },
                                ]}
                              >
                                {category.amount.toFixed(0)} DH
                              </Text>
                            </View>
                            <View
                              style={[
                                styles.budgetCategoryTrack,
                                { backgroundColor: theme.surfaceAlt },
                              ]}
                            >
                              <View
                                style={[
                                  styles.budgetCategoryFill,
                                  {
                                    width: `${Math.max(
                                      Math.round(category.ratio * 100),
                                      category.ratio > 0 ? 4 : 0
                                    )}%`,
                                    backgroundColor: category.color,
                                  },
                                ]}
                              />
                            </View>
                            <Text
                              style={[
                                styles.budgetCategoryMeta,
                                { color: theme.textSecondary },
                              ]}
                            >
                              {Math.round(category.ratio * 100)}% des dépenses ·{' '}
                              {category.count} élément{category.count === 1 ? '' : 's'}
                            </Text>
                          </View>
                        </View>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text style={[styles.dayEmpty, { color: theme.textSecondary }]}>
                    Aucune dépense enregistrée pour ce voyage.
                  </Text>
                )}
              </View>
            </>
          ) : null}

          {destination.isTrip ? (
            <>
              <View style={styles.itineraryHeader}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>
                  ITINÉRAIRE JOUR PAR JOUR
                </Text>
                {itineraryDays.length > 0 ? (
                  <Text style={[styles.itineraryCounter, { color: theme.textSecondary }]}>
                    {activeDayIndex + 1} / {itineraryDays.length}
                  </Text>
                ) : null}
              </View>
              {itineraryDays.length === 0 ? (
                <View
                  style={[
                    styles.dayCard,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                  ]}
                >
                  <Text style={[styles.dayEmpty, { color: theme.textSecondary }]}>
                    Aucune journée planifiée pour ce voyage.
                  </Text>
                </View>
              ) : (
                <>
                  <ScrollView
                    ref={itineraryScrollRef}
                    horizontal
                    pagingEnabled
                    showsHorizontalScrollIndicator={false}
                    scrollEventThrottle={16}
                    onScroll={handleDayScroll}
                    onMomentumScrollEnd={handleDayScroll}
                    style={styles.itinerarySlider}
                  >
                    {itineraryDays.map((item, dayIndex) => (
                      <View key={item.day} style={[styles.dayPage, { width: slideWidth }]}>
                        <View
                          style={[
                            styles.dayCard,
                            {
                              backgroundColor: theme.surface,
                              borderColor: theme.border,
                            },
                          ]}
                        >
                          <View style={styles.dayHeader}>
                            <View
                              style={[
                                styles.dayBadge,
                                { backgroundColor: theme.accentSoft },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.dayBadgeText,
                                  { color: theme.accentSoftText },
                                ]}
                              >
                                Jour {item.day}
                              </Text>
                            </View>
                            {item.dateLabel ? (
                              <Text
                                style={[styles.dayDate, { color: theme.textSecondary }]}
                              >
                                {item.dateLabel}
                              </Text>
                            ) : null}
                          </View>

                          {item.zone ? (
                            <View style={styles.dayZoneRow}>
                              <Ionicons
                                name="location-outline"
                                size={15}
                                color={theme.accent}
                              />
                              <Text style={[styles.dayZoneText, { color: theme.text }]}>
                                {item.zone}
                              </Text>
                            </View>
                          ) : null}

                          {dayIndex === activeDayIndex ? (
                            <>
                              {item.route.length > 0 ? (
                                <View
                                  style={[
                                    styles.routeMapBox,
                                    { backgroundColor: theme.surfaceAlt },
                                  ]}
                                >
                                  <DayRouteMap
                                    mapKey={`route-map-${destination.id}-${item.day}-${routeKey}`}
                                    points={item.route}
                                    theme={theme}
                                  />
                                </View>
                              ) : (
                                <View
                                  style={[
                                    styles.routeMapBox,
                                    styles.routeMapEmptyBox,
                                    { backgroundColor: theme.surfaceAlt },
                                  ]}
                                >
                                  <Ionicons
                                    name="location-outline"
                                    size={26}
                                    color={theme.textSecondary}
                                  />
                                  <Text
                                    style={[
                                      styles.routeMapEmptyText,
                                      { color: theme.textSecondary },
                                    ]}
                                  >
                                    Aucun lieu localisé pour cette journée.
                                  </Text>
                                  <Text
                                    style={[
                                      styles.routeMapEmptyHint,
                                      { color: theme.textSecondary },
                                    ]}
                                  >
                                    Choisissez le lieu de vos activités sur la
                                    carte pour afficher le trajet.
                                  </Text>
                                </View>
                              )}

                              {item.route.length > 0 ? (
                                <ScrollView
                                  horizontal
                                  showsHorizontalScrollIndicator={false}
                                  contentContainerStyle={styles.routeLegendRow}
                                >
                                  {item.route.map((point, index) => (
                                    <View
                                      key={`route-legend-${point.id}`}
                                      style={[
                                        styles.routeLegendItem,
                                        { backgroundColor: theme.surfaceAlt },
                                      ]}
                                    >
                                      <View
                                        style={[
                                          styles.routeLegendNumber,
                                          {
                                            backgroundColor:
                                              point.kind === 'destination'
                                                ? theme.accent
                                                : point.color,
                                          },
                                        ]}
                                      >
                                        <Text style={styles.routeLegendNumberText}>
                                          {index + 1}
                                        </Text>
                                      </View>
                                      <Text
                                        style={[
                                          styles.routeLegendText,
                                          { color: theme.text },
                                        ]}
                                        numberOfLines={1}
                                      >
                                        {point.title}
                                      </Text>
                                    </View>
                                  ))}
                                </ScrollView>
                              ) : null}
                            </>
                          ) : (
                            <View
                              style={[
                                styles.routeMapBox,
                                styles.routeMapEmptyBox,
                                { backgroundColor: theme.surfaceAlt },
                              ]}
                            >
                              <Ionicons
                                name="map-outline"
                                size={24}
                                color={theme.textSecondary}
                              />
                              <Text
                                style={[
                                  styles.routeMapEmptyText,
                                  { color: theme.textSecondary },
                                ]}
                              >
                                Carte du jour {item.day}
                              </Text>
                            </View>
                          )}

                          {item.activities.length > 0 ? (
                            item.activities.map((activity) => (
                              <View key={activity.id} style={styles.activityRow}>
                                <View
                                  style={[
                                    styles.activityIcon,
                                    { backgroundColor: `${activity.typeColor}20` },
                                  ]}
                                >
                                  <Ionicons
                                    name={activity.icon}
                                    size={16}
                                    color={activity.typeColor}
                                  />
                                </View>
                                <View style={styles.activityContent}>
                                  <View style={styles.activityTop}>
                                    <Text
                                      style={[
                                        styles.activityTitle,
                                        { color: theme.text },
                                      ]}
                                    >
                                      {activity.title}
                                    </Text>
                                    {activity.time ? (
                                      <View
                                        style={[
                                          styles.activityTimeBadge,
                                          { backgroundColor: theme.accentSoft },
                                        ]}
                                      >
                                        <Text
                                          style={[
                                            styles.activityTime,
                                            { color: theme.accentSoftText },
                                          ]}
                                        >
                                          {activity.time}
                                        </Text>
                                      </View>
                                    ) : null}
                                  </View>
                                  <View
                                    style={[
                                      styles.activityTypeBadge,
                                      { backgroundColor: `${activity.typeColor}20` },
                                    ]}
                                  >
                                    <Ionicons
                                      name={activity.icon}
                                      size={12}
                                      color={activity.typeColor}
                                    />
                                    <Text
                                      style={[
                                        styles.activityTypeText,
                                        { color: activity.typeColor },
                                      ]}
                                    >
                                      {activity.typeLabel}
                                    </Text>
                                  </View>
                                  {activity.location || activity.cost ? (
                                    <Text
                                      style={[
                                        styles.activityMeta,
                                        { color: theme.textSecondary },
                                      ]}
                                    >
                                      {[
                                        activity.location,
                                        activity.cost ? `${activity.cost} DH` : null,
                                      ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    </Text>
                                  ) : null}
                                </View>
                              </View>
                            ))
                          ) : (
                            <Text
                              style={[
                                styles.dayEmpty,
                                { color: theme.textSecondary },
                              ]}
                            >
                              Aucune activité prévue pour cette journée.
                            </Text>
                          )}
                        </View>
                      </View>
                    ))}
                  </ScrollView>

                  <View style={styles.itineraryControls}>
                    <Pressable
                      onPress={() => goToDay(activeDayIndex - 1)}
                      disabled={activeDayIndex === 0}
                      accessibilityRole="button"
                      accessibilityLabel="Jour précédent"
                      style={[
                        styles.dayArrow,
                        { backgroundColor: theme.surface, borderColor: theme.border },
                        activeDayIndex === 0 && styles.dayArrowDisabled,
                      ]}
                    >
                      <Ionicons
                        name="chevron-back"
                        size={20}
                        color={theme.text}
                      />
                    </Pressable>

                    <View style={styles.dayDots}>
                      {itineraryDays.map((item, index) => {
                        const selected = index === activeDayIndex;
                        return (
                          <Pressable
                            key={item.day}
                            onPress={() => goToDay(index)}
                            accessibilityRole="button"
                            accessibilityLabel={`Aller au jour ${item.day}`}
                            accessibilityState={{ selected }}
                            hitSlop={6}
                            style={[
                              styles.dayDot,
                              {
                                backgroundColor: selected ? theme.accent : theme.border,
                                width: selected ? 18 : 7,
                              },
                            ]}
                          />
                        );
                      })}
                    </View>

                    <Pressable
                      onPress={() => goToDay(activeDayIndex + 1)}
                      disabled={activeDayIndex === itineraryDays.length - 1}
                      accessibilityRole="button"
                      accessibilityLabel="Jour suivant"
                      style={[
                        styles.dayArrow,
                        { backgroundColor: theme.surface, borderColor: theme.border },
                        activeDayIndex === itineraryDays.length - 1 &&
                          styles.dayArrowDisabled,
                      ]}
                    >
                      <Ionicons
                        name="chevron-forward"
                        size={20}
                        color={theme.text}
                      />
                    </Pressable>
                  </View>
                </>
              )}
            </>
          ) : null}

          {isTripView ? (
            <>
              <Pressable
                onPress={
                  isTripOwner
                    ? () => setEditingTrip(true)
                    : isTripPast
                      ? undefined
                      : isEnrolled
                        ? confirmLeaveTrip
                        : handleJoinTrip
                }
                disabled={
                  isTripOwner ? false : isTripPast || joiningTrip
                }
                accessibilityRole="button"
                accessibilityLabel={
                  isTripOwner
                    ? 'Modifier le voyage'
                    : isTripPast
                      ? 'Voyage terminé'
                      : isEnrolled
                        ? 'Annuler l’inscription'
                        : 'Rejoindre le voyage'
                }
                style={[
                  styles.primaryButton,
                  isTripOwner
                    ? { backgroundColor: theme.accent }
                    : isTripPast
                      ? {
                          backgroundColor: theme.surface,
                          borderWidth: 1,
                          borderColor: theme.border,
                        }
                      : isEnrolled
                        ? {
                            backgroundColor: theme.surface,
                            borderWidth: 1,
                            borderColor: theme.danger,
                          }
                        : { backgroundColor: theme.accent },
                ]}
              >
                {joiningTrip && !isTripOwner ? (
                  <ActivityIndicator
                    size="small"
                    color={
                      isEnrolled || isTripPast
                        ? theme.textSecondary
                        : theme.accentText
                    }
                  />
                ) : (
                  <Text
                    style={[
                      styles.primaryButtonText,
                      isTripOwner
                        ? { color: theme.accentText }
                        : isTripPast
                          ? { color: theme.textSecondary }
                          : isEnrolled
                            ? { color: theme.danger }
                            : { color: theme.accentText },
                    ]}
                  >
                    {isTripOwner
                      ? 'Modifier le voyage'
                      : isTripPast
                        ? 'Voyage terminé'
                        : isEnrolled
                          ? 'Annuler l’inscription'
                          : 'Rejoindre le voyage'}
                  </Text>
                )}
              </Pressable>
              {isEnrolled ? (
                <Text style={[styles.enrollmentHint, { color: theme.textSecondary }]}>
                  Vous êtes inscrit à ce voyage.
                </Text>
              ) : null}
              <View style={styles.tripActionButtons}>
                <Pressable
                  onPress={() => navigation.navigate('TripItinerary', { tripId })}
                  style={[styles.secondaryButton, { borderColor: theme.chipBorder }]}
                >
                  <Text style={[styles.secondaryButtonText, { color: theme.text }]}>
                    Voir l’itinéraire
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => navigation.navigate('Budget', { tripId })}
                  style={[styles.secondaryButton, { borderColor: theme.chipBorder }]}
                >
                  <Text style={[styles.secondaryButtonText, { color: theme.text }]}>
                    Budget
                  </Text>
                </Pressable>
              </View>
            </>
          ) : (
            <Pressable
              onPress={() => {
                if (destination) setPickerOpen(true);
              }}
              style={[styles.primaryButton, { backgroundColor: theme.accent }]}
            >
              <Text style={[styles.primaryButtonText, { color: theme.accentText }]}>
                Ajouter au voyage
              </Text>
            </Pressable>
          )}
        </View>
      </ScrollView>

      {destination && !isTripView ? (
        <AddToTripSheet
          visible={pickerOpen}
          destination={destination}
          trips={userTrips}
          userId={user?.id}
          onClose={() => setPickerOpen(false)}
          onCreateTrip={() => navigation.navigate('CreateTrip')}
          onResult={(result) =>
            Alert.alert(result.type === 'error' ? 'Ajout impossible' : 'Voyage', result.text)
          }
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  missing: {
    padding: 20,
  },
  missingText: {
    marginTop: 20,
    fontSize: 18,
  },
  missingLoader: {
    marginTop: 24,
  },
  hero: {
    height: 265,
    overflow: 'hidden',
  },
  heroShade: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
  },
  heroHeader: {
    position: 'absolute',
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  heroActions: {
    flexDirection: 'row',
    gap: 8,
  },
  heroFooter: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 18,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '700',
  },
  heroCountry: {
    color: '#FFFFFF',
    fontSize: 15,
    marginTop: 4,
  },
  infoCard: {
    minHeight: 82,
    marginHorizontal: 20,
    marginTop: -6,
    borderWidth: 1,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  infoItem: {
    flex: 1,
    paddingHorizontal: 4,
  },
  infoDivider: {
    width: 1,
    height: 44,
  },
  infoLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 5,
  },
  content: {
    paddingHorizontal: 20,
  },
  weatherHeader: {
    marginTop: 18,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  provider: {
    fontSize: 12,
  },
  weatherCard: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
  },
  weatherRow: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
  },
  weatherDivider: {
    height: 1,
  },
  dayName: {
    flex: 1,
    fontSize: 15,
  },
  temperature: {
    width: 64,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  minTemp: {
    fontSize: 15,
  },
  maxTemp: {
    fontSize: 17,
    fontWeight: '700',
  },
  weatherState: {
    height: 130,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weatherStateText: {
    fontSize: 14,
    marginTop: 8,
  },
  descriptionCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginTop: 8,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
  },
  planDivider: {
    height: 1,
    marginVertical: 16,
  },
  planBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  planBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  planBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  planFacts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    borderRadius: 12,
    padding: 12,
    marginTop: 14,
  },
  planFact: {
    flexGrow: 1,
    flexBasis: 120,
    gap: 4,
  },
  planFactLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  planFactValue: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  planSectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 18,
    marginBottom: 10,
  },
  planList: {
    gap: 14,
  },
  planStop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  planStopSpaced: {
    marginTop: 0,
  },
  planActivityItem: {
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 10,
    marginLeft: 10,
  },
  planNumber: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  planNumberText: {
    fontSize: 13,
    fontWeight: '700',
  },
  planStopContent: {
    flex: 1,
    gap: 2,
  },
  planDay: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  planStopTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  planStopDetail: {
    fontSize: 13,
    lineHeight: 19,
  },
  budgetCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginTop: 8,
    gap: 14,
  },
  budgetSummary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  budgetSummaryItem: {
    flexGrow: 1,
    flexBasis: 80,
    gap: 3,
  },
  budgetSummaryLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  budgetSummaryValue: {
    fontSize: 15,
    fontWeight: '700',
  },
  budgetProgressTrack: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  budgetProgressFill: {
    height: '100%',
    borderRadius: 999,
  },
  budgetCategoryList: {
    gap: 0,
  },
  budgetCategoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  budgetCategoryIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  budgetCategoryContent: {
    flex: 1,
    gap: 5,
  },
  budgetCategoryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  budgetCategoryName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  budgetCategoryAmount: {
    fontSize: 14,
    fontWeight: '700',
  },
  budgetCategoryTrack: {
    height: 5,
    borderRadius: 999,
    overflow: 'hidden',
  },
  budgetCategoryFill: {
    height: '100%',
    borderRadius: 999,
  },
  budgetCategoryMeta: {
    fontSize: 11,
  },
  itineraryHeader: {
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  itineraryCounter: {
    fontSize: 12,
    fontWeight: '600',
  },
  routeMapBox: {
    height: 210,
    borderRadius: 12,
    position: 'relative',
  },
  routeMapEmptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    gap: 6,
  },
  routeMap: {
    ...StyleSheet.absoluteFillObject,
  },
  routeMapEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    gap: 6,
  },
  routeMapEmptyText: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  routeMapEmptyHint: {
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
  },
  routeLegendRow: {
    gap: 8,
    paddingTop: 2,
  },
  routeLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 5,
    maxWidth: 200,
  },
  routeLegendNumber: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routeLegendNumberText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  routeLegendText: {
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 1,
  },
  itinerarySlider: {
    marginTop: 8,
  },
  dayPage: {
    paddingRight: 0,
  },
  itineraryControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 12,
  },
  dayArrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayArrowDisabled: {
    opacity: 0.35,
  },
  dayDots: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dayDot: {
    height: 7,
    borderRadius: 999,
  },
  dayCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginTop: 8,
    gap: 10,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dayBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  dayBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  dayDate: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  dayZoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dayZoneText: {
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  dayEmpty: {
    fontSize: 13,
    lineHeight: 19,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  activityIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityContent: {
    flex: 1,
    gap: 3,
  },
  activityTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  activityTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  activityTimeBadge: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  activityTime: {
    fontSize: 11,
    fontWeight: '700',
  },
  activityTypeBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  activityTypeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  activityMeta: {
    fontSize: 12,
    lineHeight: 17,
  },
  primaryButton: {
    height: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '700',
  },
  enrollmentHint: {
    marginTop: 8,
    fontSize: 12,
    textAlign: 'center',
  },
  tripActionButtons: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  secondaryButton: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
