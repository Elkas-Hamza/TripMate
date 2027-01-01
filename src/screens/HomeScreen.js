import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
import { useCatalog } from '../hooks/useCatalog';
import { useHomeTrips } from '../hooks/useHomeTrips';
import { fetchTripWeather } from '../services/weather';
import {
  daysUntil,
  formatCountdown,
  formatLongDate,
  formatTripRange,
} from '../utils/date';
import {
  parseTripDate,
  pickHomeTrip,
  resolveTripDestination,
} from '../utils/trips';
import DestinationImage from '../components/DestinationImage';
import FavoriteButton from '../components/FavoriteButton';
import SectionTitle from '../components/SectionTitle';
import ThemeToggleButton from '../components/ThemeToggleButton';
import Skeleton from '../components/ui/Skeleton';

const ALL_CATEGORIES = 'Tout';
const FORECAST_HORIZON_DAYS = 15;

export default function HomeScreen({ navigation }) {
  const { theme } = useTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { destinations, status: catalogStatus } = useCatalog();
  const { trips, loading: tripsLoading, error: tripsError } = useHomeTrips();
  const [category, setCategory] = useState(ALL_CATEGORIES);

  const firstName = user?.fullName?.split(' ')[0] || 'Voyageur';
  const initial = firstName.charAt(0).toUpperCase();

  // Affiche le voyage dont la période contient aujourd'hui, sinon le prochain par date.
  const homeTrip = useMemo(() => pickHomeTrip(trips, new Date()), [trips]);
  const tripDestination = homeTrip
    ? resolveTripDestination(homeTrip.trip, destinations)
    : null;
  const tripStart = homeTrip ? parseTripDate(homeTrip.trip.startDate) : null;

  const categories = useMemo(() => {
    const names = [...new Set(destinations.map((item) => item.category).filter(Boolean))];
    return [ALL_CATEGORIES, ...names];
  }, [destinations]);

  const filtered = useMemo(
    () =>
      destinations
        .filter((item) => category === ALL_CATEGORIES || item.category === category)
        .sort(
          (first, second) =>
            (second.enrolledCount ?? 0) - (first.enrolledCount ?? 0) ||
            (second.rating ?? 0) - (first.rating ?? 0)
        ),
    [destinations, category]
  );
  const popular = filtered.slice(0, 6);
  const popularIds = new Set(popular.map((item) => item.id));
  const inspirations = filtered.filter((item) => !popularIds.has(item.id)).slice(0, 2);

  const favoriteDestinations = useMemo(
    () => destinations.filter((item) => isFavorite(item.id)).slice(0, 3),
    [destinations, isFavorite]
  );

  const forecastLatitude = tripDestination?.latitude ?? null;
  const forecastLongitude = tripDestination?.longitude ?? null;
  const forecastStart = homeTrip?.trip.startDate ?? null;
  const forecastEnd = homeTrip?.trip.endDate ?? null;
  const canForecast =
    Number.isFinite(forecastLatitude) &&
    Number.isFinite(forecastLongitude) &&
    tripStart !== null &&
    daysUntil(tripStart) <= FORECAST_HORIZON_DAYS;

  const [forecast, setForecast] = useState({ key: null, data: null });
  const forecastKey = canForecast
    ? `${forecastLatitude}|${forecastLongitude}|${forecastStart}|${forecastEnd}`
    : null;

  useEffect(() => {
    if (!canForecast) return undefined;

    let active = true;
    fetchTripWeather({
      latitude: forecastLatitude,
      longitude: forecastLongitude,
      startDate: parseTripDate(forecastStart),
      endDate: parseTripDate(forecastEnd),
    })
      .then((result) => {
        if (active) setForecast({ key: forecastKey, data: result });
      })
      .catch((error) => {
        console.warn('Météo indisponible', error);
      });
    return () => {
      active = false;
    };
  }, [canForecast, forecastKey, forecastLatitude, forecastLongitude, forecastStart, forecastEnd]);

  const weather = forecast.key === forecastKey ? forecast.data : null;

  const openDestination = (item) => {
    if (item.source === 'trip' || item.tripId) {
      navigation.navigate('DestinationDetail', { tripId: item.tripId || item.id, trip: item.trip });
      return;
    }
    navigation.navigate('DestinationDetail', { destinationId: item.id, destination: item });
  };

  const renderTripCard = () => {
    if (tripsLoading) {
      return <Skeleton height={300} radius={16} />;
    }

    if (!homeTrip) {
      return (
        <View style={[styles.emptyTrip, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[styles.emptyTitle, { color: theme.text }]}>Créez votre premier voyage</Text>
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
            Choisissez vos dates et vos destinations pour commencer.
          </Text>
          <Pressable
            onPress={() => navigation.navigate('CreateTrip')}
            style={[styles.primaryButton, { backgroundColor: theme.accent }]}
          >
            <Text style={[styles.primaryButtonText, { color: theme.accentText }]}>Nouveau voyage</Text>
          </Pressable>
        </View>
      );
    }

    const { trip, status } = homeTrip;
    const pillText =
      status.kind === 'ongoing'
        ? `Jour ${status.currentDay} sur ${status.totalDays}`
        : formatCountdown(status.daysUntil);

    return (
      <Pressable
        onPress={() => navigation.navigate('DestinationDetail', { tripId: trip.id, trip })}
        style={[styles.tripCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
      >
        <View style={styles.tripHero}>
          <DestinationImage source={tripDestination?.image} style={styles.tripImage} />
          <View style={styles.tripShade} />
          <View style={styles.tripTop}>
            <View style={[styles.pill, { backgroundColor: theme.accentSoft }]}>
              <Text style={[styles.pillText, { color: theme.accentSoftText }]}>{pillText}</Text>
            </View>
            {weather ? (
              <View style={styles.weatherPill}>
                <Ionicons name="partly-sunny-outline" size={14} color="#FFFFFF" />
                <Text style={styles.weatherText}>
                  {weather.max}° / {weather.min}°
                </Text>
              </View>
            ) : null}
          </View>
          <View style={styles.tripBottom}>
            <Text style={styles.tripTitle} numberOfLines={2}>
              {trip.title || 'Voyage sans titre'}
            </Text>
            <Text style={styles.tripDates}>
              {formatTripRange(tripStart, parseTripDate(trip.endDate))}
            </Text>
          </View>
        </View>
        <View style={styles.tripActions}>
          <Pressable
            onPress={() => navigation.navigate('TripItinerary', { tripId: trip.id })}
            style={[styles.primaryButton, { backgroundColor: theme.accent }]}
          >
            <Text style={[styles.primaryButtonText, { color: theme.accentText }]}>Voir l’itinéraire</Text>
          </Pressable>
          <Pressable
            onPress={() => navigation.navigate('Budget', { tripId: trip.id })}
            style={[styles.secondaryButton, { borderColor: theme.chipBorder }]}
          >
            <Text style={[styles.secondaryButtonText, { color: theme.text }]}>Budget</Text>
          </Pressable>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.greeting}>
            <Text style={[styles.hello, { color: theme.text }]} numberOfLines={1}>
              Bonjour, {firstName}
            </Text>
            <Text style={[styles.date, { color: theme.textSecondary }]}>{formatLongDate(new Date())}</Text>
          </View>
          <View style={styles.headerActions}>
            <ThemeToggleButton />
            <Pressable
              onPress={() => navigation.navigate('Profil')}
              accessibilityRole="button"
              accessibilityLabel="Ouvrir le profil"
              style={[styles.avatar, { backgroundColor: theme.accentSoft }]}
            >
              <Text style={[styles.avatarText, { color: theme.accentSoftText }]}>{initial}</Text>
            </Pressable>
          </View>
        </View>

        <Pressable
          onPress={() => navigation.navigate('Explorer')}
          style={[styles.search, { backgroundColor: theme.surface, borderColor: theme.border }]}
        >
          <Ionicons name="search" size={20} color={theme.textSecondary} />
          <TextInput
            placeholder="Où voulez-vous aller ?"
            placeholderTextColor={theme.textSecondary}
            editable={false}
            pointerEvents="none"
            style={[styles.searchInput, { color: theme.text }]}
          />
        </Pressable>

        <View style={styles.block}>{renderTripCard()}</View>

        {tripsError ? (
          <Text style={[styles.inlineError, { color: theme.danger }]}>
            Vos voyages n’ont pas pu être chargés. Vérifiez votre connexion.
          </Text>
        ) : null}

        <View style={styles.section}>
          <SectionTitle title="Catégories" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {categories.map((item) => {
              const selected = item === category;
              return (
                <Pressable
                  key={item}
                  onPress={() => setCategory(item)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? theme.accent : theme.surface,
                      borderColor: selected ? theme.accent : theme.chipBorder,
                    },
                  ]}
                >
                  <Text style={[styles.chipText, { color: selected ? theme.accentText : theme.text }]}>
                    {item}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.section}>
          <SectionTitle
            title="Destinations populaires"
            actionLabel="Voir tout"
            onActionPress={() => navigation.navigate('Explorer')}
          />
          {catalogStatus === 'loading' ? (
            <View style={styles.row}>
              <Skeleton width={160} height={200} radius={14} />
              <Skeleton width={160} height={200} radius={14} />
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
              {popular.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => openDestination(item)}
                  style={[styles.popularCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
                >
                  <View style={styles.popularImageWrap}>
                    <DestinationImage source={item.image} />
                    <View style={styles.favoriteSlot}>
                      <FavoriteButton active={isFavorite(item.id)} onPress={() => toggleFavorite(item.id)} />
                    </View>
                  </View>
                  <View style={styles.popularText}>
                    <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={[styles.cardSubtitle, { color: theme.textSecondary }]} numberOfLines={1}>
                      {[
                        item.country,
                        item.enrolledCount > 0
                          ? `${item.enrolledCount} inscrit${item.enrolledCount > 1 ? 's' : ''}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          )}
        </View>

        {inspirations.length > 0 ? (
          <View style={styles.section}>
            <SectionTitle title="Inspirations" />
            <View style={styles.list}>
              {inspirations.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => openDestination(item)}
                  style={[styles.inspirationCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
                >
                  <View style={styles.inspirationImage}>
                    <DestinationImage source={item.image} />
                  </View>
                  <View style={styles.inspirationText}>
                    <Text style={[styles.cardTitle, { color: theme.text }]}>
                      {item.source === 'trip' ? item.country || item.name : item.country}
                    </Text>
                    <Text style={[styles.cardSubtitle, { color: theme.textSecondary }]}>
                      {item.source === 'trip'
                        ? item.name
                        : `Capitale : ${item.capital} · Langue : ${item.language}`}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {favoriteDestinations.length > 0 ? (
          <View style={styles.section}>
            <SectionTitle
              title="Mes favoris"
              actionLabel="Tout voir"
              onActionPress={() => navigation.navigate('Favoris')}
            />
            <View style={styles.favoritesRow}>
              {favoriteDestinations.map((item) => (
                <Pressable key={item.id} onPress={() => openDestination(item)} style={styles.favoriteMini}>
                  <DestinationImage source={item.image} />
                  <View style={styles.favoriteMiniLabel}>
                    <Text style={styles.favoriteMiniText} numberOfLines={1}>
                      {item.name}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  greeting: {
    flex: 1,
    marginRight: 12,
  },
  hello: {
    fontSize: 26,
    fontWeight: '700',
  },
  date: {
    fontSize: 14,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '700',
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    marginBottom: 20,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
  },
  block: {
    marginBottom: 24,
  },
  inlineError: {
    fontSize: 13,
    marginBottom: 16,
  },
  tripCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 8,
  },
  tripHero: {
    height: 200,
    borderRadius: 12,
    overflow: 'hidden',
    justifyContent: 'space-between',
  },
  tripImage: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  tripShade: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
  },
  tripTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 12,
  },
  tripBottom: {
    padding: 14,
  },
  tripTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '700',
  },
  tripDates: {
    color: '#FFFFFF',
    fontSize: 14,
    marginTop: 2,
  },
  pill: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  weatherPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  weatherText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  tripActions: {
    flexDirection: 'row',
    gap: 10,
    padding: 8,
    paddingTop: 12,
  },
  primaryButton: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    fontSize: 15,
    fontWeight: '600',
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
    fontSize: 15,
    fontWeight: '600',
  },
  emptyTrip: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  emptyText: {
    fontSize: 14,
    marginBottom: 8,
  },
  section: {
    marginBottom: 24,
  },
  chips: {
    gap: 10,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '500',
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  popularCard: {
    width: 160,
    borderWidth: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  popularImageWrap: {
    height: 130,
  },
  favoriteSlot: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  popularText: {
    padding: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  cardSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  list: {
    gap: 12,
  },
  inspirationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
    gap: 14,
  },
  inspirationImage: {
    width: 80,
    height: 80,
    borderRadius: 10,
    overflow: 'hidden',
  },
  inspirationText: {
    flex: 1,
  },
  favoritesRow: {
    flexDirection: 'row',
    gap: 10,
  },
  favoriteMini: {
    flex: 1,
    height: 120,
    borderRadius: 12,
    overflow: 'hidden',
  },
  favoriteMiniLabel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  favoriteMiniText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
});
