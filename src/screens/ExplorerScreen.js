import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DestinationImage from '../components/DestinationImage';
import ThemeToggleButton from '../components/ThemeToggleButton';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../theme/ThemeContext';
import {
  enrollInTrip,
  leaveTrip,
  subscribePublicTrips,
  subscribeUserEnrollments,
} from '../services/firestore/trips';

const FILTERS = ['Tout', 'Montagnes', 'Îles', 'Plages', 'Villes'];

function parseTripDate(value) {
  if (typeof value !== 'string') return null;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatTripDates(startDate, endDate) {
  const start = parseTripDate(startDate);
  const end = parseTripDate(endDate);
  if (!start || !end) return 'Dates non renseignées';
  const options = { day: 'numeric', month: 'short', year: 'numeric' };
  return `${start.toLocaleDateString('fr-FR', options)} – ${end.toLocaleDateString('fr-FR', options)}`;
}

function getDestinations(trip) {
  return Array.isArray(trip?.destinations) ? trip.destinations : [];
}

function getDestinationNames(destinations) {
  if (!Array.isArray(destinations)) return [];
  return destinations
    .map((destination) => destination.name || destination.city || destination.place)
    .filter(Boolean);
}

function getTripCountry(trip) {
  const destinations = getDestinations(trip);
  const firstDestination = destinations[0];
  return (
    firstDestination?.country ||
    getDestinationNames(destinations)[0] ||
    'Voyage'
  );
}

function getTripDuration(trip) {
  const destinations = getDestinations(trip);
  const explicitDays = Array.isArray(trip?.days) ? trip.days.length : 0;
  return Number(trip?.duration) || explicitDays || destinations.length || 1;
}

function getTripCategories(trip) {
  const categories = new Set();
  if (trip?.category) categories.add(trip.category);
  getDestinations(trip).forEach((destination) => {
    if (destination?.category) categories.add(destination.category);
  });
  return categories;
}

export default function ExplorerScreen({ navigation }) {
  const { theme } = useTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('Tout');
  const [showFilters, setShowFilters] = useState(true);
  const [trips, setTrips] = useState([]);
  const [enrolledTripIds, setEnrolledTripIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [joinError, setJoinError] = useState(null);
  const [joiningId, setJoiningId] = useState(null);
  const [leavingId, setLeavingId] = useState(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};

    try {
      unsubscribe = subscribePublicTrips(
        (items) => {
          if (!active) return;
          setTrips(items);
          setLoadError(null);
          setLoading(false);
        },
        (error) => {
          if (!active) return;
          console.warn('Chargement des voyages publics impossible', error);
          setLoadError(error);
          setLoading(false);
        }
      );
    } catch (error) {
      Promise.resolve().then(() => {
        if (!active) return;
        console.warn('Abonnement aux voyages publics impossible', error);
        setLoadError(error);
        setLoading(false);
      });
    }

    return () => {
      active = false;
      unsubscribe();
    };
  }, [retryKey]);

  useEffect(() => {
    if (!user?.id) return undefined;
    return subscribeUserEnrollments(
      user.id,
      setEnrolledTripIds,
      (error) => console.warn('Chargement des inscriptions impossible', error)
    );
  }, [user?.id]);

  const filteredTrips = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('fr');

    return trips.filter((trip) => {
      const destinations = getDestinations(trip);
      const destinationNames = getDestinationNames(destinations).join(' ');
      const searchableText = `${trip.title || ''} ${destinationNames}`.toLocaleLowerCase('fr');
      const matchesQuery = !normalizedQuery || searchableText.includes(normalizedQuery);
      const matchesFilter =
        filter === 'Tout' ||
        getTripCategories(trip).has(filter) ||
        String(trip.title || '').toLocaleLowerCase('fr').includes(filter.toLocaleLowerCase('fr'));
      return matchesQuery && matchesFilter;
    });
  }, [filter, query, trips]);

  const popularTrips = useMemo(() => trips.slice(0, 3), [trips]);

  const resetFilters = () => {
    setQuery('');
    setFilter('Tout');
  };

  const joinTrip = async (trip) => {
    if (!user?.id || joiningId || leavingId) return;
    setJoiningId(trip.id);
    setJoinError(null);

    try {
      await enrollInTrip(user.id, trip.id);
      setEnrolledTripIds((current) =>
        current.includes(trip.id) ? current : [...current, trip.id]
      );
    } catch (error) {
      console.warn('Inscription au voyage impossible', error);
      setJoinError({ tripId: trip.id, message: error.message || 'Réessayez plus tard.' });
      const conflictingTrip = error?.conflictingTrip;
      if (error?.code === 'TRIP_DATE_OVERLAP' && conflictingTrip?.id) {
        Alert.alert(
          'Inscription impossible',
          error.message,
          [
            { text: 'Fermer', style: 'cancel' },
            {
              text: 'Voir le voyage',
              onPress: () =>
                navigation.navigate('DestinationDetail', {
                  tripId: conflictingTrip.id,
                  trip: conflictingTrip,
                }),
            },
          ]
        );
      }
    } finally {
      setJoiningId(null);
    }
  };

  const handleLeaveTrip = async (trip) => {
    if (!user?.id || joiningId || leavingId) return;
    setLeavingId(trip.id);
    setJoinError(null);

    try {
      await leaveTrip(user.id, trip.id);
      setEnrolledTripIds((current) => current.filter((id) => id !== trip.id));
    } catch (error) {
      console.warn('Annulation de l’inscription impossible', error);
      setJoinError({ tripId: trip.id, message: 'Annulation impossible. Réessayez.' });
    } finally {
      setLeavingId(null);
    }
  };

  const confirmLeaveTrip = (trip) => {
    if (joiningId || leavingId) return;
    Alert.alert(
      'Annuler l’inscription',
      'Voulez-vous vraiment quitter ce voyage ?',
      [
        { text: 'Non', style: 'cancel' },
        {
          text: 'Annuler l’inscription',
          style: 'destructive',
          onPress: () => handleLeaveTrip(trip),
        },
      ]
    );
  };

  const openTrip = (trip) => {
    navigation.navigate('DestinationDetail', { tripId: trip.id, trip });
  };

  const retryLoading = () => {
    setLoading(true);
    setLoadError(null);
    setRetryKey((current) => current + 1);
  };

  const hasActiveSearch = query.trim().length > 0 || filter !== 'Tout';
  const resultsEmpty = !loading && !loadError && filteredTrips.length === 0;

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <View
        style={[
          styles.header,
          {
            backgroundColor: theme.surface,
            borderBottomColor: theme.border,
            paddingTop: insets.top + 14,
          },
        ]}
      >
        <View style={styles.headerTop}>
          <Text style={[styles.title, { color: theme.text }]}>Explorer</Text>
          <View style={styles.headerActions}>
            <ThemeToggleButton />
            <Pressable
              onPress={() => navigation.navigate('Favoris')}
              accessibilityRole="button"
              accessibilityLabel="Ouvrir mes favoris"
              style={styles.headerIconButton}
            >
              <Ionicons name="heart-outline" size={24} color={theme.text} />
            </Pressable>
          </View>
        </View>

        <View
          style={[
            styles.searchRow,
            { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
          ]}
        >
          <Ionicons name="search" size={22} color={theme.textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Titre, ville ou pays…"
            placeholderTextColor={theme.textSecondary}
            style={[styles.searchInput, { color: theme.text }]}
            returnKeyType="search"
          />
          <Pressable
            onPress={() => setShowFilters((current) => !current)}
            accessibilityRole="button"
            accessibilityLabel="Afficher ou masquer les filtres"
            hitSlop={6}
            style={styles.filterButton}
          >
            <Ionicons name="options-outline" size={22} color={theme.textSecondary} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 28 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {showFilters ? (
          <View style={styles.section}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {FILTERS.map((item) => {
                const selected = item === filter;
                return (
                  <Pressable
                    key={item}
                    onPress={() => setFilter(item)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected ? theme.accent : theme.surface,
                        borderColor: selected ? theme.accent : theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: selected ? theme.accentText : theme.text },
                      ]}
                    >
                      {item}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        {popularTrips.length > 0 ? (
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
              Destinations populaires
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.popularRow}
            >
              {popularTrips.map((trip) => {
                const destinations = getDestinations(trip);
                const firstDestination = destinations[0];
                const title = trip.title || 'Voyage sans titre';
                const duration = getTripDuration(trip);

                return (
                  <Pressable
                    key={trip.id}
                    onPress={() => openTrip(trip)}
                    accessibilityRole="button"
                    accessibilityLabel={`${title} – Voir les détails`}
                    style={[
                      styles.popularCard,
                      { backgroundColor: theme.surface, borderColor: theme.border },
                    ]}
                  >
                    <View style={[styles.popularImageWrap, { backgroundColor: theme.placeholder }]}>
                      <DestinationImage source={firstDestination?.image} />
                      <View style={styles.popularShade} />
                      <Text style={styles.popularTitle} numberOfLines={2}>
                        {title}
                      </Text>
                    </View>
                    <View style={styles.popularFooter}>
                      <Text
                        style={[styles.popularCountry, { color: theme.textSecondary }]}
                        numberOfLines={1}
                      >
                        {getTripCountry(trip)}
                      </Text>
                      <View style={styles.popularDuration}>
                        <Ionicons name="time-outline" size={15} color={theme.accent} />
                        <Text style={[styles.popularDurationText, { color: theme.text }]}>
                          {duration} j
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>Résultats</Text>

          {loading ? (
            <View
              style={[
                styles.stateCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <ActivityIndicator color={theme.accent} />
              <Text style={[styles.stateTitle, { color: theme.text }]}>
                Chargement des voyages…
              </Text>
              <Text style={[styles.stateText, { color: theme.textSecondary }]}>
                Récupération des voyages publics depuis Firebase.
              </Text>
            </View>
          ) : loadError ? (
            <View
              style={[
                styles.stateCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Ionicons name="cloud-offline-outline" size={34} color={theme.danger} />
              <Text style={[styles.stateTitle, { color: theme.text }]}>
                Impossible de charger les voyages
              </Text>
              <Text style={[styles.stateText, { color: theme.textSecondary }]}>
                Vérifiez les règles Firestore et votre connexion.
              </Text>
              <Pressable
                onPress={retryLoading}
                style={[styles.stateButton, { backgroundColor: theme.accent }]}
              >
                <Text style={[styles.stateButtonText, { color: theme.accentText }]}>
                  Réessayer
                </Text>
              </Pressable>
            </View>
          ) : resultsEmpty ? (
            <View
              style={[
                styles.stateCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Ionicons name="search-outline" size={34} color={theme.textSecondary} />
              <Text style={[styles.stateTitle, { color: theme.text }]}>
                {trips.length > 0 || hasActiveSearch
                  ? 'Aucun résultat trouvé'
                  : 'Aucun voyage public pour le moment'}
              </Text>
              <Text style={[styles.stateText, { color: theme.textSecondary }]}>
                {trips.length > 0 || hasActiveSearch
                  ? 'Essayez un autre titre, une autre ville ou réinitialisez les filtres.'
                  : 'Les créateurs peuvent publier un voyage dans Mes voyages pour le proposer ici.'}
              </Text>
              {hasActiveSearch ? (
                <Pressable
                  onPress={resetFilters}
                  style={[styles.stateButton, { backgroundColor: theme.accent }]}
                >
                  <Text style={[styles.stateButtonText, { color: theme.accentText }]}>
                    Réinitialiser la recherche
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <View
              style={[
                styles.resultsCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              {filteredTrips.map((trip, index) => {
                const destinations = getDestinations(trip);
                const firstDestination = destinations[0];
                const destinationNames = getDestinationNames(destinations);
                const isOwner = trip.ownerId === user?.id;
                const isEnrolled = enrolledTripIds.includes(trip.id);
                const isJoining = joiningId === trip.id;
                const isLeaving = leavingId === trip.id;
                const title = trip.title || 'Voyage sans titre';
                const duration = getTripDuration(trip);

                return (
                  <View key={trip.id}>
                    {index > 0 ? (
                      <View style={[styles.resultDivider, { backgroundColor: theme.border }]} />
                    ) : null}
                    <View style={styles.resultRow}>
                      <Pressable
                        onPress={() => openTrip(trip)}
                        accessibilityRole="button"
                        accessibilityLabel={`${title} – Voir les détails`}
                        style={({ pressed }) => [
                          styles.resultMain,
                          pressed && styles.pressed,
                        ]}
                      >
                        <View
                          style={[
                            styles.resultImage,
                            { backgroundColor: theme.placeholder },
                          ]}
                        >
                          <DestinationImage source={firstDestination?.image} />
                        </View>
                        <View style={styles.resultContent}>
                          <Text
                            style={[styles.resultTitle, { color: theme.text }]}
                            numberOfLines={2}
                          >
                            {title}
                          </Text>
                          <Text
                            style={[styles.resultSubtitle, { color: theme.textSecondary }]}
                            numberOfLines={1}
                          >
                            {destinationNames.join(' · ') || 'Aucune étape'}
                          </Text>
                          <Text
                            style={[styles.resultMeta, { color: theme.textSecondary }]}
                            numberOfLines={1}
                          >
                            {formatTripDates(trip.startDate, trip.endDate)} · {duration} j
                          </Text>
                        </View>
                      </Pressable>

                      <View style={styles.resultAction}>
                        {isOwner ? (
                          <View
                            style={[
                              styles.statusBadge,
                              { backgroundColor: theme.accentSoft },
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusBadgeText,
                                { color: theme.accentSoftText },
                              ]}
                            >
                              Votre voyage
                            </Text>
                          </View>
                        ) : isEnrolled ? (
                          <>
                            <View
                              style={[
                                styles.statusBadge,
                                { backgroundColor: theme.accentSoft },
                              ]}
                            >
                              <Ionicons
                                name="checkmark-circle"
                                size={14}
                                color={theme.accentSoftText}
                              />
                              <Text
                                style={[
                                  styles.statusBadgeText,
                                  { color: theme.accentSoftText },
                                ]}
                              >
                                Inscrit
                              </Text>
                            </View>
                            <Pressable
                              onPress={() => confirmLeaveTrip(trip)}
                              disabled={Boolean(joiningId || leavingId)}
                              accessibilityRole="button"
                              accessibilityLabel={`Annuler l’inscription à ${title}`}
                              style={[
                                styles.leaveButton,
                                { borderColor: theme.danger },
                                Boolean(joiningId || leavingId) && styles.disabled,
                              ]}
                            >
                              {isLeaving ? (
                                <ActivityIndicator size="small" color={theme.danger} />
                              ) : (
                                <Text style={[styles.leaveButtonText, { color: theme.danger }]}>
                                  Annuler
                                </Text>
                              )}
                            </Pressable>
                          </>
                        ) : (
                          <Pressable
                            onPress={() => joinTrip(trip)}
                            disabled={Boolean(joiningId || leavingId)}
                            accessibilityRole="button"
                            accessibilityLabel={`Rejoindre ${title}`}
                            style={[
                              styles.joinButton,
                              { backgroundColor: theme.accent },
                              Boolean(joiningId) && styles.disabled,
                            ]}
                          >
                            {isJoining ? (
                              <ActivityIndicator size="small" color={theme.accentText} />
                            ) : (
                              <>
                                <Ionicons
                                  name="airplane-outline"
                                  size={14}
                                  color={theme.accentText}
                                />
                                <Text
                                  style={[
                                    styles.joinButtonText,
                                    { color: theme.accentText },
                                  ]}
                                >
                                  Rejoindre
                                </Text>
                              </>
                            )}
                          </Pressable>
                        )}
                        {joinError?.tripId === trip.id ? (
                          <Text style={[styles.joinError, { color: theme.danger }]}>
                            {joinError.message}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.25,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerIconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchRow: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
    paddingRight: 4,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    height: 44,
    fontSize: 15,
  },
  filterButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 22,
    gap: 28,
  },
  section: {
    gap: 12,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  chipsRow: {
    gap: 8,
    paddingBottom: 2,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  popularRow: {
    gap: 12,
    paddingBottom: 2,
  },
  popularCard: {
    width: 224,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  popularImageWrap: {
    height: 140,
    position: 'relative',
    overflow: 'hidden',
  },
  popularShade: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  popularTitle: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 22,
  },
  popularFooter: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  popularCountry: {
    flex: 1,
    fontSize: 13,
  },
  popularDuration: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  popularDurationText: {
    fontSize: 13,
    fontWeight: '600',
  },
  resultsCard: {
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  resultDivider: {
    height: 1,
    marginHorizontal: 12,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 8,
  },
  resultMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
  },
  pressed: {
    opacity: 0.7,
  },
  resultImage: {
    width: 76,
    height: 64,
    borderRadius: 12,
    overflow: 'hidden',
    flexShrink: 0,
  },
  resultContent: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  resultTitle: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 21,
  },
  resultSubtitle: {
    fontSize: 12,
  },
  resultMeta: {
    fontSize: 11,
  },
  resultAction: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 4,
    maxWidth: 96,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  joinButton: {
    minHeight: 34,
    borderRadius: 10,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  joinButtonText: {
    fontSize: 12,
    fontWeight: '700',
  },
  leaveButton: {
    minHeight: 26,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaveButtonText: {
    fontSize: 11,
    fontWeight: '700',
  },
  joinError: {
    fontSize: 10,
    textAlign: 'right',
  },
  disabled: {
    opacity: 0.65,
  },
  stateCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  stateTitle: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  stateText: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  stateButton: {
    minHeight: 40,
    borderRadius: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
