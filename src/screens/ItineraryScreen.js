import React, { useEffect, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { useTripPlanning } from '../context/TripPlanningContext';
import { doc, onSnapshot } from 'firebase/firestore';
import { getFirebaseDb } from '../services/firebase';
import Button from '../components/ui/Button';
import IconButton from '../components/IconButton';
import TripMapView from '../components/trips/TripMapView';
import ItineraryPlanner from '../components/trips/ItineraryPlanner';
import {
  formatShortDate,
  getTripBudgetNumber,
  getTripDays,
  getTripTotalSpent,
  parseTripDate,
} from '../utils/tripPlanning';

export default function ItineraryScreen({ navigation, route }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const {
    trips,
    selectedTrip,
    selectedTripId,
    setSelectedTripId,
    setStartDate,
    addActivity,
    updateActivity,
    deleteActivity,
    toggleActivityCompleted,
    addDay,
    deleteDayAndActivities,
    setDayZone,
  } = useTripPlanning();

  const tripIdParam = route?.params?.tripId;
  const [fetchedTrip, setFetchedTrip] = useState(null);

  // Synchronise le voyage actif si l'écran est ouvert avec un tripId spécifique
  useEffect(() => {
    if (tripIdParam) {
      setSelectedTripId(tripIdParam);
    }
  }, [tripIdParam, setSelectedTripId]);

  const shouldFetchTrip = Boolean(tripIdParam) && !trips.some((t) => t.id === tripIdParam);

  // Charge le voyage directement depuis Firestore quand il n'est pas dans la liste
  // des voyages possédés (cas d'un voyage rejoint via l'Explorer).
  useEffect(() => {
    if (!shouldFetchTrip) return undefined;
    let active = true;
    const unsubscribe = onSnapshot(
      doc(getFirebaseDb(), 'trips', tripIdParam),
      (snap) => {
        if (!active) return;
        setFetchedTrip(snap.exists() ? { ...snap.data(), id: snap.id } : null);
      },
      (error) => {
        if (!active) return;
        console.warn('Chargement du voyage rejoint impossible', error);
        setFetchedTrip(null);
      }
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [shouldFetchTrip, tripIdParam, setFetchedTrip]);

  // Privilégie le voyage demandé par l'URL (tripId), qu'il soit possédé ou rejoint.
  const trip = useMemo(() => {
    if (tripIdParam) {
      return (
        trips.find((t) => t.id === tripIdParam) ||
        (shouldFetchTrip ? fetchedTrip : null) ||
        selectedTrip
      );
    }
    return selectedTrip;
  }, [trips, selectedTrip, tripIdParam, shouldFetchTrip, fetchedTrip]);

  const days = useMemo(() => getTripDays(trip), [trip]);
  const startDate = useMemo(
    () => parseTripDate(trip?.startDate) || new Date(),
    [trip?.startDate]
  );

  const [rawSelectedDay, setSelectedDay] = useState(days[0] || 1);
  const selectedDay = days.includes(rawSelectedDay) ? rawSelectedDay : days[0] || 1;
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [mapScope, setMapScope] = useState('all'); // 'all' | 'day'

  if (!trip) {
    return (
      <View
        style={[
          styles.emptyScreen,
          { backgroundColor: theme.background, paddingTop: insets.top + 12 },
        ]}
      >
        <View style={styles.topBar}>
          {navigation?.canGoBack() ? (
            <IconButton name="arrow-back" onPress={() => navigation.goBack()} />
          ) : null}
          <Text style={[styles.headerTitle, { color: theme.text }]}>Itinéraire</Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.emptyCenter}>
          <Ionicons name="map-outline" size={44} color={theme.textSecondary} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            Aucun voyage sélectionné
          </Text>
          <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
            Créez d’abord un voyage pour sélectionner et construire son itinéraire.
          </Text>
          <Button
            title="Créer un voyage"
            icon="add"
            onPress={() => navigation.navigate('CreateTrip')}
            style={styles.createBtn}
          />
        </View>
      </View>
    );
  }

  const totalSpent = getTripTotalSpent(trip);
  const budgetTotal = getTripBudgetNumber(trip);

  const onChangeStartDate = (event, date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }
    if (date) {
      setStartDate(date, trip.id);
    }
  };

  const openBudgetForTrip = () => {
    setSelectedTripId(trip.id);
    navigation.navigate('Budget', { tripId: trip.id });
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: theme.background, paddingTop: insets.top + 8 },
      ]}
    >
      {/* En-tête du voyage */}
      <View style={styles.topBar}>
        <IconButton name="arrow-back" onPress={() => navigation.goBack()} />
        <View style={styles.titleBlock}>
          <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
            {trip ? trip.title : 'Itinéraire'}
          </Text>
          <TouchableOpacity
            style={styles.startDateBtn}
            onPress={() => setShowDatePicker((prev) => !prev)}
          >
            <Ionicons name="calendar-outline" size={14} color={theme.accent} />
            <Text style={[styles.startDateText, { color: theme.accent }]}>
              Départ : {formatShortDate(startDate)} {startDate.getFullYear()}
            </Text>
            <Ionicons name="chevron-down" size={13} color={theme.accent} />
          </TouchableOpacity>
        </View>

        <Pressable
          onPress={openBudgetForTrip}
          accessibilityRole="button"
          accessibilityLabel="Voir le budget de ce voyage"
          style={[styles.budgetPill, { backgroundColor: theme.accentSoft }]}
        >
          <Ionicons name="wallet-outline" size={15} color={theme.accentSoftText} />
          <Text style={[styles.budgetPillText, { color: theme.accentSoftText }]}>
            {totalSpent.toFixed(0)}
            {budgetTotal > 0 ? `/${budgetTotal.toFixed(0)}` : ''} DH
          </Text>
        </Pressable>
      </View>

      {/* Sélecteur de voyage synchronisé avec Mes voyages & Budget */}
      <View style={styles.tripSelectorSection}>
        <Text style={[styles.selectorLabel, { color: theme.textSecondary }]}>
          SÉLECTIONNER UN VOYAGE ({trips.length})
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tripChipsRow}
        >
          {trips.map((item) => {
            const active = item.id === selectedTripId;
            const actCount = Array.isArray(item.activities) ? item.activities.length : 0;
            return (
              <TouchableOpacity
                key={item.id}
                onPress={() => {
                  setSelectedTripId(item.id);
                  setSelectedDay(getTripDays(item)[0] || 1);
                }}
                activeOpacity={0.8}
                style={[
                  styles.tripChip,
                  {
                    backgroundColor: active ? theme.accent : theme.surface,
                    borderColor: active ? theme.accent : theme.border,
                  },
                ]}
              >
                <View style={styles.tripChipTop}>
                  <Ionicons
                    name="airplane-outline"
                    size={14}
                    color={active ? '#FFFFFF' : theme.accent}
                  />
                  <Text
                    style={[
                      styles.tripChipTitle,
                      { color: active ? '#FFFFFF' : theme.text },
                    ]}
                    numberOfLines={1}
                  >
                    {item.title || 'Voyage sans titre'}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.tripChipSub,
                    { color: active ? 'rgba(255,255,255,0.85)' : theme.textSecondary },
                  ]}
                  numberOfLines={1}
                >
                  {actCount} activité{actCount > 1 ? 's' : ''} •{' '}
                  {getTripDays(item).length} j
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {showDatePicker ? (
        <View
          style={[
            styles.datePickerBox,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <DateTimePicker
            value={startDate}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={onChangeStartDate}
          />
          {Platform.OS === 'ios' ? (
            <TouchableOpacity
              style={[styles.okBtn, { backgroundColor: theme.accent }]}
              onPress={() => setShowDatePicker(false)}
            >
              <Text style={styles.okBtnText}>OK</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Filtre de la carte : Tout le voyage vs Jour sélectionné */}
        <View style={styles.mapScopeRow}>
          {[
            { id: 'all', label: 'Tout le voyage' },
            { id: 'day', label: `Jour ${selectedDay}` },
          ].map((option) => {
            const active = mapScope === option.id;
            return (
              <Pressable
                key={option.id}
                onPress={() => setMapScope(option.id)}
                style={[
                  styles.scopeChip,
                  {
                    backgroundColor: active ? theme.accent : theme.surface,
                    borderColor: active ? theme.accent : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.scopeText,
                    { color: active ? theme.accentText : theme.textSecondary },
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <TripMapView
          destinations={trip.destinations}
          activities={trip.activities}
          selectedDay={mapScope === 'day' ? selectedDay : null}
          height={200}
          title={
            mapScope === 'day'
              ? `Carte • Jour ${selectedDay}`
              : `Carte • ${trip.title || 'Voyage'}`
          }
          style={styles.mapCard}
        />

        <ItineraryPlanner
          days={days}
          startDate={startDate}
          destinations={trip.destinations}
          dayZones={trip.dayZones}
          activities={trip.activities}
          budgetLimit={trip.budgetLimit}
          selectedDay={selectedDay}
          onSelectDay={setSelectedDay}
          onChangeDayZone={(dayNum, zoneName) => setDayZone(dayNum, zoneName, trip.id)}
          onAddActivity={(payload) => addActivity(payload, trip.id)}
          onUpdateActivity={(id, payload) => updateActivity(id, payload, trip.id)}
          onDeleteActivity={(id) => deleteActivity(id, trip.id)}
          onToggleCompleted={(id) => toggleActivityCompleted(id, trip.id)}
          onAddDay={() => addDay(trip.id)}
          onDeleteDay={(dayToDelete) => deleteDayAndActivities(dayToDelete, trip.id)}
          embedded
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  emptyScreen: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 10,
  },
  titleBlock: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '700',
  },
  headerSpacer: {
    width: 44,
  },
  startDateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  startDateText: {
    fontSize: 12,
    fontWeight: '600',
  },
  budgetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
  },
  budgetPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  tripSelectorSection: {
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  selectorLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  tripChipsRow: {
    gap: 8,
    paddingBottom: 2,
  },
  tripChip: {
    minWidth: 138,
    maxWidth: 195,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 2,
  },
  tripChipTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tripChipTitle: {
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  tripChipSub: {
    fontSize: 11,
    fontWeight: '600',
  },
  datePickerBox: {
    marginHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    padding: 8,
    marginBottom: 10,
  },
  okBtn: {
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 6,
  },
  okBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: 16,
  },
  mapScopeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  scopeChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  scopeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  mapCard: {
    marginBottom: 14,
  },
  emptyCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  createBtn: {
    marginTop: 8,
    minWidth: 180,
  },
});
