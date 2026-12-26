import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import Button from '../../components/ui/Button';
import TripCard from '../../components/trips/TripCard';
import { deleteTrip, subscribeTrips } from '../../services/firestore/trips';
import CreateTripScreen from './CreateTripScreen';

export default function MyTripsScreen({ navigation }) {
  const { user } = useAuth();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editingTrip, setEditingTrip] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [retryKey, setRetryKey] = useState(0);
  const userId = user?.id;
  const deletingRef = useRef(false);

  useEffect(() => {
    if (!user?.id) return undefined;

    return subscribeTrips(
      user.id,
      (items) => {
        setTrips(items);
        setLoading(false);
      },
      (subscriptionError) => {
        console.warn('Chargement des voyages Firestore impossible', subscriptionError);
        setError(subscriptionError);
        setLoading(false);
      }
    );
  }, [user?.id, retryKey]);

  const handleUpdated = useCallback((updatedTrip) => {
    setTrips((current) =>
      current.map((trip) =>
        trip.id === updatedTrip.id ? { ...trip, ...updatedTrip } : trip
      )
    );
    setEditingTrip(null);
  }, []);

  const performDelete = useCallback(
    async (trip) => {
      if (!userId || deletingRef.current) return;
      deletingRef.current = true;
      setDeletingId(trip.id);
      try {
        await deleteTrip(userId, trip.id);
        setTrips((current) => current.filter((item) => item.id !== trip.id));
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
    [userId]
  );

  const confirmDelete = useCallback(
    (trip) => {
      Alert.alert(
        'Supprimer ce voyage ?',
        `Voulez-vous supprimer « ${trip.title || 'Voyage sans titre'} » ? Cette action est définitive.`,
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

  const hasLoadError = !user?.id || Boolean(error);
  const isLoading = Boolean(user?.id) && loading;

  return (
    <View style={[styles.screen, { backgroundColor: theme.background, paddingTop: insets.top + 12 }]}>
      <View style={styles.header}>
        <View style={styles.heading}>
          <Text style={[styles.title, { color: theme.text }]}>Mes voyages</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Retrouvez vos prochaines aventures
          </Text>
        </View>
        <View style={[styles.headerIcon, { backgroundColor: theme.accentSoft }]}>
          <Ionicons name="airplane-outline" size={22} color={theme.accentSoftText} />
        </View>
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
              onPress={() => {
                setLoading(true);
                setError(null);
                setRetryKey((current) => current + 1);
              }}
              style={styles.retryButton}
            />
          ) : null}
        </View>
      ) : (
        <FlatList
          data={trips}
          keyExtractor={(trip) => trip.id}
          renderItem={({ item }) => (
            <TripCard
              trip={item}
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
            <View style={[styles.emptyState, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <View style={[styles.emptyIcon, { backgroundColor: theme.accentSoft }]}>
                <Ionicons name="map-outline" size={30} color={theme.accentSoftText} />
              </View>
              <Text style={[styles.emptyTitle, { color: theme.text }]}>Aucun voyage pour le moment</Text>
              <Text style={[styles.stateText, { color: theme.textSecondary }]}>
                Créez un voyage pour organiser vos dates et vos destinations.
              </Text>
            </View>
          }
        />
      )}

      {!isLoading && !hasLoadError ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 12, backgroundColor: theme.background }]}>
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
    paddingBottom: 20,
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
    fontSize: 14,
  },
  headerIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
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
