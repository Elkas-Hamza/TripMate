import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Alert,
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { useTripPlanning } from '../../context/TripPlanningContext';
import { useTheme } from '../../theme/ThemeContext';
import Button from '../../components/ui/Button';
import TripCard from '../../components/trips/TripCard';
import TripMapView from '../../components/trips/TripMapView';
import CreateTripScreen from './CreateTripScreen';

export default function MyTripsScreen({ navigation }) {
  const { user } = useAuth();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const {
    trips,
    tripsLoading,
    tripsError,
    reloadTrips,
    setSelectedTripId,
    deleteTripById,
  } = useTripPlanning();

  const [editingTrip, setEditingTrip] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [showAllMap, setShowAllMap] = useState(false);
  const deletingRef = useRef(false);
  const userId = user?.id;

  const allDestinations = useMemo(
    () => trips.flatMap((t) => (Array.isArray(t.destinations) ? t.destinations : [])),
    [trips]
  );

  const allActivities = useMemo(
    () => trips.flatMap((t) => (Array.isArray(t.activities) ? t.activities : [])),
    [trips]
  );

  const handleUpdated = useCallback(() => {
    setEditingTrip(null);
  }, []);

  const performDelete = useCallback(
    async (trip) => {
      if (!userId || deletingRef.current) return;
      deletingRef.current = true;
      setDeletingId(trip.id);
      try {
        await deleteTripById(trip.id);
      } catch (deleteError) {
        console.warn('Suppression du voyage Firestore impossible', deleteError);
        Alert.alert(
          'Suppression impossible',
          deleteError?.message || 'Vérifiez votre connexion puis réessayez.'
        );
      } finally {
        deletingRef.current = false;
        setDeletingId(null);
      }
    },
    [deleteTripById, userId]
  );

  const confirmDelete = useCallback(
    (trip) => {
      Alert.alert(
        'Supprimer ce voyage ?',
        `Voulez-vous supprimer « ${trip.title || 'Voyage sans titre'} » ainsi que son itinéraire et son budget ? Cette action est définitive.`,
        [
          { text: 'Annuler', style: 'cancel' },
          {
            text: 'Supprimer',
            style: 'destructive',
            onPress: () => performDelete(trip),
          },
        ]
      );
    },
    [performDelete]
  );

  const openItinerary = useCallback(
    (trip) => {
      setSelectedTripId(trip.id);
      navigation.navigate('TripItinerary', { tripId: trip.id });
    },
    [navigation, setSelectedTripId]
  );

  const openBudget = useCallback(
    (trip) => {
      setSelectedTripId(trip.id);
      navigation.navigate('Budget', { tripId: trip.id });
    },
    [navigation, setSelectedTripId]
  );

  if (editingTrip) {
    return (
      <CreateTripScreen
        key={editingTrip?.id || 'new-trip'}
        initialTrip={editingTrip}
        onBack={() => {
          setEditingTrip(null);
        }}
        onUpdated={handleUpdated}
      />
    );
  }

  const hasLoadError = !user?.id || Boolean(tripsError);
  const isLoading = Boolean(user?.id) && tripsLoading;

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: theme.background, paddingTop: insets.top + 12 },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.heading}>
          <Text style={[styles.title, { color: theme.text }]}>Mes voyages</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Voyages, itinéraires, carte et budgets synchronisés
          </Text>
        </View>
        {trips.length > 0 ? (
          <View style={styles.headerButtons}>
            <Pressable
              onPress={() => navigation.navigate('TripItinerary')}
              accessibilityRole="button"
              accessibilityLabel="Ouvrir l’itinéraire des voyages"
              style={[
                styles.mapToggleBtn,
                { backgroundColor: theme.accentSoft },
              ]}
            >
              <Ionicons
                name="calendar-outline"
                size={17}
                color={theme.accentSoftText}
              />
              <Text style={[styles.mapToggleText, { color: theme.accentSoftText }]}>
                Itinéraire
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setShowAllMap((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel={
                showAllMap ? 'Masquer la carte des voyages' : 'Afficher la carte des voyages'
              }
              style={[
                styles.mapToggleBtn,
                {
                  backgroundColor: showAllMap ? theme.accent : theme.accentSoft,
                },
              ]}
            >
              <Ionicons
                name="map-outline"
                size={17}
                color={showAllMap ? theme.accentText : theme.accentSoftText}
              />
              <Text
                style={[
                  styles.mapToggleText,
                  { color: showAllMap ? theme.accentText : theme.accentSoftText },
                ]}
              >
                Carte
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={[styles.headerIcon, { backgroundColor: theme.accentSoft }]}>
            <Ionicons name="airplane-outline" size={22} color={theme.accentSoftText} />
          </View>
        )}
      </View>

      {isLoading ? (
        <View style={styles.centerState}>
          <ActivityIndicator color={theme.accent} />
          <Text style={[styles.stateText, { color: theme.textSecondary }]}>
            Chargement de vos voyages…
          </Text>
        </View>
      ) : hasLoadError ? (
        <View style={styles.centerState}>
          <Ionicons name="cloud-offline-outline" size={38} color={theme.danger} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            Impossible de charger vos voyages
          </Text>
          <Text style={[styles.stateText, { color: theme.textSecondary }]}>
            {user?.id
              ? 'Vérifiez votre connexion puis réessayez.'
              : 'Connectez-vous pour consulter vos voyages.'}
          </Text>
          {user?.id ? (
            <Button
              title="Réessayer"
              icon="refresh-outline"
              onPress={reloadTrips}
              style={styles.retryButton}
            />
          ) : null}
        </View>
      ) : (
        <FlatList
          data={trips}
          keyExtractor={(trip) => trip.id}
          ListHeaderComponent={
            showAllMap && trips.length > 0 ? (
              <TripMapView
                destinations={allDestinations}
                activities={allActivities}
                height={230}
                title="Carte de tous mes voyages"
                style={styles.allTripsMap}
              />
            ) : null
          }
          renderItem={({ item }) => (
            <TripCard
              trip={item}
              onOpenItinerary={() => openItinerary(item)}
              onOpenBudget={() => openBudget(item)}
              onEdit={() => setEditingTrip(item)}
              onDelete={() => confirmDelete(item)}
              deleting={deletingId === item.id}
            />
          )}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: insets.bottom + 24 },
            trips.length === 0 && styles.emptyList,
          ]}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View
              style={[
                styles.emptyState,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <View style={[styles.emptyIcon, { backgroundColor: theme.accentSoft }]}>
                <Ionicons name="map-outline" size={30} color={theme.accentSoftText} />
              </View>
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                Aucun voyage pour le moment
              </Text>
              <Text style={[styles.stateText, { color: theme.textSecondary }]}>
                Créez un voyage pour planifier vos dates, vos destinations sur la carte,
                votre itinéraire et votre budget.
              </Text>
            </View>
          }
        />
      )}

      {!isLoading && !hasLoadError ? (
        <View
          style={[
            styles.footer,
            { paddingBottom: insets.bottom + 12, backgroundColor: theme.background },
          ]}
        >
          <Button
            title="Nouveau voyage"
            icon="add"
            onPress={() => navigation.navigate('CreateTrip')}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 12,
  },
  heading: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
  },
  headerIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mapToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
  },
  mapToggleText: {
    fontSize: 13,
    fontWeight: '700',
  },
  allTripsMap: {
    marginBottom: 4,
  },
  list: {
    paddingHorizontal: 20,
    paddingTop: 4,
    gap: 16,
  },
  emptyList: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  emptyState: {
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 24,
    paddingVertical: 28,
    gap: 10,
  },
  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  stateText: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },
  retryButton: {
    marginTop: 8,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
});
