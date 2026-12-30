import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { useFavorites } from '../context/FavoritesContext';
import { useTripPlanning } from '../context/TripPlanningContext';
import { getDestination } from '../data/destinations';
import {
  categories,
  currentTrip,
  draftTrip,
  inspirations,
  popularDestinationIds,
  previewStates,
} from '../data/home';
import { fetchTripWeather } from '../services/weather';
import { daysUntil, formatCountdown, formatLongDate, formatTripRange } from '../utils/date';
import DestinationImage from '../components/DestinationImage';
import FavoriteButton from '../components/FavoriteButton';
import SectionTitle from '../components/SectionTitle';
import ThemeToggleButton from '../components/ThemeToggleButton';

export default function HomeScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { favoriteIds, isFavorite, toggleFavorite } = useFavorites();
  const { selectedTrip } = useTripPlanning();
  const [previewState, setPreviewState] = useState('Prévu');
  const [category, setCategory] = useState('Tout');
  const [weather, setWeather] = useState(null);

  const isLoading = previewState === 'Chargement';
  const hasTrip = previewState !== 'Nouveau';
  const destination = getDestination(currentTrip.destinationId);
  const popularDestinations = popularDestinationIds.map(getDestination).filter(Boolean);
  const favoriteDestinations = favoriteIds.map(getDestination).filter(Boolean).slice(0, 3);
  const countdown = daysUntil(currentTrip.startDate);

  useEffect(() => {
    if (!hasTrip || isLoading) {
      return;
    }
    let active = true;
    fetchTripWeather({
      latitude: destination.latitude,
      longitude: destination.longitude,
      startDate: currentTrip.startDate,
      endDate: currentTrip.endDate,
    })
      .then((result) => {
        if (active) setWeather(result);
      })
      .catch((error) => {
        console.warn('Météo indisponible', error);
        if (active) setWeather(null);
      });
    return () => {
      active = false;
    };
  }, [hasTrip, isLoading, destination]);

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.greeting}>
            <Text style={[styles.hello, { color: theme.text }]}>Bonjour, Camille</Text>
            <Text style={[styles.date, { color: theme.textSecondary }]}>{formatLongDate(new Date())}</Text>
          </View>
          <View style={styles.headerActions}>
            <ThemeToggleButton />
            <View style={[styles.avatar, { backgroundColor: theme.placeholder }]} />
          </View>
        </View>

        <View style={[styles.segment, { backgroundColor: theme.placeholder }]}>
          {previewStates.map((state) => {
            const selected = state === previewState;
            return (
              <Pressable
                key={state}
                onPress={() => setPreviewState(state)}
                style={[styles.segmentItem, selected && { backgroundColor: theme.surface }]}
              >
                <Text
                  style={[
                    styles.segmentLabel,
                    { color: selected ? theme.text : theme.textSecondary },
                    selected && styles.segmentLabelSelected,
                  ]}
                >
                  {state}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.search, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Ionicons name="search" size={20} color={theme.textSecondary} />
          <TextInput
            placeholder="Où voulez-vous aller ?"
            placeholderTextColor={theme.textSecondary}
            style={[styles.searchInput, { color: theme.text }]}
          />
        </View>

        {isLoading ? (
          <View style={[styles.skeletonTrip, { backgroundColor: theme.placeholder }]} />
        ) : hasTrip ? (
          <View style={[styles.tripCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={styles.tripHero}>
              <DestinationImage source={destination.image} style={styles.tripImage} />
              <View style={styles.tripShade} />
              <View style={styles.tripTop}>
                <View style={[styles.pill, { backgroundColor: theme.accentSoft }]}>
                  <Text style={[styles.pillText, { color: theme.accentSoftText }]}>
                    {previewState === 'En cours'
                      ? `Jour ${currentTrip.ongoingDay} sur ${currentTrip.totalDays}`
                      : formatCountdown(countdown)}
                  </Text>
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
                <Text style={styles.tripTitle}>{currentTrip.title}</Text>
                <Text style={styles.tripDates}>
                  {formatTripRange(currentTrip.startDate, currentTrip.endDate)}
                </Text>
              </View>
            </View>
            <View style={styles.tripActions}>
              <Pressable
                onPress={() =>
                  selectedTrip
                    ? navigation.navigate('TripItinerary', { tripId: selectedTrip.id })
                    : navigation.navigate('Mes voyages')
                }
                style={[styles.primaryButton, { backgroundColor: theme.accent }]}
              >
                <Text style={[styles.primaryButtonText, { color: theme.accentText }]}>Voir l’itinéraire</Text>
              </Pressable>
              <Pressable
                onPress={() => navigation.navigate('Budget')}
                style={[styles.secondaryButton, { borderColor: theme.chipBorder }]}
              >
                <Text style={[styles.secondaryButtonText, { color: theme.text }]}>Budget</Text>
              </Pressable>
            </View>
          </View>
        ) : (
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
        )}

        {hasTrip && !isLoading ? (
          <View style={styles.section}>
            <SectionTitle title="Reprendre une planification" />
            <Pressable style={[styles.draftCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <View style={styles.draftText}>
                <Text style={[styles.draftTitle, { color: theme.text }]}>{draftTrip.title}</Text>
                <Text style={[styles.draftStep, { color: theme.link }]}>
                  Étape {draftTrip.step} sur {draftTrip.totalSteps}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={theme.textSecondary} />
            </Pressable>
          </View>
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
          <SectionTitle title="Destinations populaires" actionLabel="Voir tout" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {popularDestinations.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => navigation.navigate('DestinationDetail', { destinationId: item.id })}
                style={[styles.popularCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
              >
                <View style={styles.popularImageWrap}>
                  <DestinationImage source={item.image} />
                  <View style={styles.favoriteSlot}>
                    <FavoriteButton active={isFavorite(item.id)} onPress={() => toggleFavorite(item.id)} />
                  </View>
                </View>
                <View style={styles.popularText}>
                  <Text style={[styles.cardTitle, { color: theme.text }]}>{item.name}</Text>
                  <Text style={[styles.cardSubtitle, { color: theme.textSecondary }]}>
                    {item.country} ({item.countryCode})
                  </Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View style={styles.section}>
          <SectionTitle title="Inspirations" />
          <View style={styles.list}>
            {inspirations.map((item) => (
              <View key={item.id} style={[styles.inspirationCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <View style={styles.inspirationImage}>
                  <DestinationImage source={item.image} />
                </View>
                <View style={styles.inspirationText}>
                  <Text style={[styles.cardTitle, { color: theme.text }]}>{item.title}</Text>
                  <Text style={[styles.cardSubtitle, { color: theme.textSecondary }]}>
                    Capitale : {item.capital} · Langue : {item.language}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {favoriteDestinations.length > 0 ? (
          <View style={styles.section}>
            <SectionTitle
              title="Mes favoris"
              actionLabel="Tout voir"
              onActionPress={() => navigation.navigate('Favoris')}
            />
            <View style={styles.favoritesRow}>
              {favoriteDestinations.map((item) => (
                <View key={item.id} style={styles.favoriteMini}>
                  <DestinationImage source={item.image} />
                  <View style={styles.favoriteMiniLabel}>
                    <Text style={styles.favoriteMiniText}>{item.name}</Text>
                  </View>
                </View>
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
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  greeting: {
    flex: 1,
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
  },
  segment: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 9,
  },
  segmentLabel: {
    fontSize: 13,
  },
  segmentLabelSelected: {
    fontWeight: '600',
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
  tripCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 8,
    marginBottom: 24,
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
  skeletonTrip: {
    height: 300,
    borderRadius: 16,
    marginBottom: 24,
  },
  emptyTrip: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
    gap: 8,
    marginBottom: 24,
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
  draftCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
  },
  draftText: {
    flex: 1,
  },
  draftTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  draftStep: {
    fontSize: 14,
    marginTop: 2,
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
