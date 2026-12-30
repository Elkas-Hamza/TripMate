import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../theme/ThemeContext';
import {
  enrollInTrip,
  subscribePublicTrips,
  subscribeUserEnrollments,
} from '../services/firestore/trips';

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

function getDestinationNames(destinations) {
  if (!Array.isArray(destinations)) return [];
  return destinations
    .map((destination) => destination.name || destination.city || destination.place)
    .filter(Boolean);
}

export default function ExplorerScreen({ navigation }) {
  const { theme } = useTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [trips, setTrips] = useState([]);
  const [enrolledTripIds, setEnrolledTripIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [joinError, setJoinError] = useState(null);
  const [joiningId, setJoiningId] = useState(null);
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
    if (!normalizedQuery) return trips;

    return trips.filter((trip) => {
      const destinationNames = getDestinationNames(trip.destinations).join(' ');
      const searchableText = `${trip.title || ''} ${destinationNames}`.toLocaleLowerCase('fr');
      return searchableText.includes(normalizedQuery);
    });
  }, [query, trips]);

  const joinTrip = async (trip) => {
    if (!user?.id || joiningId) return;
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
    } finally {
      setJoiningId(null);
    }
  };

  const retryLoading = () => {
    setLoading(true);
    setLoadError(null);
    setRetryKey((current) => current + 1);
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View style={styles.heading}>
            <Text style={[styles.title, { color: theme.text }]}>Explorer</Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              Découvrez des voyages à rejoindre
            </Text>
          </View>
          <ThemeToggleButton />
        </View>

        <View style={[styles.searchRow, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Ionicons name="search" size={21} color={theme.textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Titre ou destination..."
            placeholderTextColor={theme.textSecondary}
            style={[styles.searchInput, { color: theme.text }]}
            returnKeyType="search"
          />
        </View>

        <Text style={[styles.resultsTitle, { color: theme.textSecondary }]}>VOYAGES PUBLICS</Text>

        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator color={theme.accent} />
            <Text style={[styles.stateText, { color: theme.textSecondary }]}>Chargement des voyages…</Text>
          </View>
        ) : loadError ? (
          <View style={styles.centerState}>
            <Ionicons name="cloud-offline-outline" size={38} color={theme.danger} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>Impossible de charger les voyages.</Text>
            <Text style={[styles.stateText, { color: theme.textSecondary }]}>
              Vérifiez les règles Firestore et votre connexion.
            </Text>
            <Button title="Réessayer" icon="refresh-outline" onPress={retryLoading} style={styles.retryButton} />
          </View>
        ) : filteredTrips.length === 0 ? (
          <View style={[styles.emptyState, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Ionicons name="airplane-outline" size={38} color={theme.textSecondary} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>
              {trips.length === 0 ? 'Aucun voyage public pour le moment' : 'Aucun résultat trouvé'}
            </Text>
            <Text style={[styles.stateText, { color: theme.textSecondary }]}>
              {trips.length === 0
                ? 'Les créateurs peuvent publier un voyage dans Mes voyages pour le proposer ici.'
                : 'Essayez un autre titre ou une autre destination.'}
            </Text>
          </View>
        ) : (
          <View style={styles.tripList}>
            {filteredTrips.map((trip) => {
              const destinations = Array.isArray(trip.destinations) ? trip.destinations : [];
              const firstDestination = destinations[0];
              const destinationNames = getDestinationNames(destinations);
              const isOwner = trip.ownerId === user?.id;
              const isEnrolled = enrolledTripIds.includes(trip.id);
              const isJoining = joiningId === trip.id;
              const tripTitle = trip.title || 'Voyage sans titre';

              return (
                <Card key={trip.id} style={styles.tripCard} contentStyle={styles.tripCardContent}>
                  <Pressable
                    onPress={() =>
                      navigation.navigate('DestinationDetail', {
                        destinationId: firstDestination?.id,
                        destination: firstDestination,
                      })
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`${tripTitle} – Voir les détails`}
                    style={({ pressed }) => pressed && styles.tripPressable}
                  >
                    <View style={[styles.tripImage, { backgroundColor: theme.placeholder }]}>
                      <DestinationImage source={firstDestination?.image} />
                    </View>
                    <View style={styles.tripDetails}>
                      <Text style={[styles.tripTitle, { color: theme.text }]} numberOfLines={2}>
                        {tripTitle}
                      </Text>
                      <Text style={[styles.tripDestinations, { color: theme.textSecondary }]} numberOfLines={2}>
                        {destinationNames.join(' · ') || 'Destination non renseignée'}
                      </Text>
                      <View style={styles.metaRow}>
                        <Ionicons name="calendar-outline" size={16} color={theme.accent} />
                        <Text style={[styles.metaText, { color: theme.textSecondary }]}>
                          {formatTripDates(trip.startDate, trip.endDate)}
                        </Text>
                      </View>
                      <View style={styles.metaRow}>
                        <Ionicons name="time-outline" size={16} color={theme.accent} />
                        <Text style={[styles.metaText, { color: theme.textSecondary }]}>
                          {trip.duration || destinations.length} jour{(trip.duration || destinations.length) === 1 ? '' : 's'}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                  <View style={styles.tripActions}>
                    {isOwner ? (
                      <Button title="Votre voyage" disabled style={styles.joinButton} />
                    ) : isEnrolled ? (
                      <Button title="Inscrit" icon="checkmark-circle-outline" disabled style={styles.joinButton} />
                    ) : (
                      <Button
                        title="Rejoindre ce voyage"
                        icon="airplane-outline"
                        loading={isJoining}
                        loadingTitle="Inscription…"
                        disabled={Boolean(joiningId)}
                        onPress={() => joinTrip(trip)}
                        style={styles.joinButton}
                      />
                    )}
                    {joinError?.tripId === trip.id ? (
                      <Text style={[styles.joinError, { color: theme.danger }]}>{joinError.message}</Text>
                    ) : null}
                  </View>
                </Card>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 20 },
  header: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  heading: { flex: 1, gap: 3 },
  title: { fontSize: 26, fontWeight: '700' },
  subtitle: { fontSize: 14 },
  searchRow: {
    height: 54,
    borderWidth: 1,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    marginBottom: 22,
    gap: 10,
  },
  searchInput: { flex: 1, height: '100%', fontSize: 15 },
  resultsTitle: { fontSize: 12, fontWeight: '700', marginBottom: 10 },
  tripList: { gap: 14 },
  tripCard: { padding: 0, overflow: 'hidden' },
  tripCardContent: { flex: 1 },
  tripPressable: { opacity: 0.75 },
  tripImage: { height: 160 },
  tripDetails: { padding: 16, gap: 8 },
  tripActions: { paddingHorizontal: 16, paddingBottom: 16 },
  tripTitle: { fontSize: 18, fontWeight: '700' },
  tripDestinations: { fontSize: 14, lineHeight: 20 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  metaText: { fontSize: 13, flexShrink: 1 },
  joinButton: { marginTop: 6 },
  joinError: { fontSize: 13, marginTop: 2 },
  centerState: { flex: 1, minHeight: 280, alignItems: 'center', justifyContent: 'center', gap: 12 },
  emptyState: {
    minHeight: 220,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 18,
    padding: 24,
    gap: 10,
  },
  emptyTitle: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
  stateText: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  retryButton: { minWidth: 150, marginTop: 6 },
});
