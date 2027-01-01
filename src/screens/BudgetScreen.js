import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { useTripPlanning } from '../context/TripPlanningContext';
import { doc, onSnapshot } from 'firebase/firestore';
import { getFirebaseDb } from '../services/firebase';
import Button from '../components/ui/Button';
import IconButton from '../components/IconButton';
import {
  BUDGET_CATEGORIES,
  formatTripDateRange,
  getBudgetCategoryInfo,
  getTripBudgetNumber,
  getTripTotalSpent,
} from '../utils/tripPlanning';

export default function BudgetScreen({ navigation, route }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const isDark = theme.mode === 'dark';

  const {
    trips,
    tripsLoading,
    tripsError,
    reloadTrips,
    selectedTrip,
    selectedTripId,
    setSelectedTripId,
    setBudgetLimit,
    addExpense,
    updateExpense,
    deleteExpense,
  } = useTripPlanning();

  const tripIdParam = route?.params?.tripId;
  const [fetchedTrip, setFetchedTrip] = useState(null);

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

  // Données d'affichage du voyage (possédé ou rejoint), sans retomber sur
  // les données du contexte qui pourraient appartenir à un autre voyage.
  const tripExpenses = useMemo(
    () => (Array.isArray(trip?.expenses) ? trip.expenses : []),
    [trip]
  );
  const tripBudgetLimit = trip?.budgetLimit ?? '';

  const colors = {
    bg: theme.background,
    card: theme.surface || theme.tabBar,
    text: theme.text,
    textMuted: theme.textSecondary,
    border: theme.border,
    accent: theme.accent,
    accentSoft: theme.accentSoft,
    accentSoftText: theme.accentSoftText,
    inputBg: isDark ? '#0E1014' : '#F1F5F9',
    danger: theme.danger || '#EF4444',
    success: theme.success || '#10B981',
  };

  const [activeFilter, setActiveFilter] = useState('Toutes');
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Transport');
  const [error, setError] = useState('');

  const openAddModal = () => {
    if (!trip) return;
    setEditingId(null);
    setLabel('');
    setAmount('');
    setCategory('Transport');
    setError('');
    setModalVisible(true);
  };

  const openEditModal = (item) => {
    setEditingId(item.id);
    setLabel(item.label);
    setAmount(String(item.amount));
    setCategory(item.category);
    setError('');
    setModalVisible(true);
  };

  const handleSaveExpense = () => {
    if (!trip) return;
    const parsedAmount = parseFloat(amount.replace(',', '.'));
    if (!label.trim()) {
      setError('Veuillez saisir un libellé.');
      return;
    }
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setError('Veuillez saisir un montant valide (> 0).');
      return;
    }

    if (editingId) {
      updateExpense(
        editingId,
        {
          label: label.trim(),
          amount: parsedAmount,
          category,
        },
        trip.id
      );
    } else {
      addExpense(
        {
          label: label.trim(),
          amount: parsedAmount,
          category,
        },
        trip.id
      );
    }
    setModalVisible(false);
  };

  const handleDeleteExpense = (item) => {
    if (!trip) return;
    const message = item.fromItinerary
      ? 'Supprimer cette dépense ? Le coût estimé sera également retiré de l’activité associée dans l’itinéraire.'
      : 'Supprimer cette dépense ?';
    Alert.alert('Supprimer', message, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => deleteExpense(item.id, trip.id),
      },
    ]);
  };

  const totalSpent = useMemo(
    () =>
      tripExpenses.reduce((sum, item) => {
        const value = parseFloat(item?.amount);
        return sum + (Number.isFinite(value) ? value : 0);
      }, 0),
    [tripExpenses]
  );

  const numericLimit = parseFloat(String(tripBudgetLimit || '').replace(',', '.')) || 0;
  const remaining = numericLimit - totalSpent;
  const progress = numericLimit > 0 ? Math.min(totalSpent / numericLimit, 1) : 0;
  const percent = numericLimit > 0 ? Math.round((totalSpent / numericLimit) * 100) : 0;

  const breakdownByCategory = useMemo(() => {
    return BUDGET_CATEGORIES.map((cat) => {
      const sum = tripExpenses
        .filter((e) => e.category === cat.id)
        .reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
      const ratio = totalSpent > 0 ? sum / totalSpent : 0;
      return { ...cat, sum, ratio };
    });
  }, [tripExpenses, totalSpent]);

  const filteredExpenses = useMemo(() => {
    if (activeFilter === 'Toutes') return tripExpenses;
    return tripExpenses.filter((e) => e.category === activeFilter);
  }, [tripExpenses, activeFilter]);

  const renderExpense = ({ item }) => {
    const cat = getBudgetCategoryInfo(item.category);
    return (
      <TouchableOpacity
        style={[
          styles.expenseCard,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
        onPress={() => openEditModal(item)}
        activeOpacity={0.7}
      >
        <View style={[styles.catIconBox, { backgroundColor: `${cat.color}20` }]}>
          <Ionicons name={cat.icon} size={20} color={cat.color} />
        </View>
        <View style={styles.expenseBody}>
          <View style={styles.titleRow}>
            <Text style={[styles.expenseTitle, { color: colors.text }]} numberOfLines={1}>
              {item.label}
            </Text>
            {item.fromItinerary ? (
              <View style={[styles.syncBadge, { backgroundColor: colors.accentSoft }]}>
                <Text style={[styles.syncBadgeText, { color: colors.accentSoftText }]}>
                  {item.day ? `Itinéraire • J${item.day}` : 'Itinéraire'}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={[styles.expenseMeta, { color: colors.textMuted }]}>
            {item.category} • {item.date}
          </Text>
        </View>
        <View style={styles.expenseRight}>
          <Text style={[styles.expenseAmount, { color: colors.text }]}>
            -{Number(item.amount || 0).toFixed(0)} DH
          </Text>
          <TouchableOpacity onPress={() => handleDeleteExpense(item)}>
            <Ionicons name="trash-outline" size={16} color={colors.danger} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  if (tripsLoading) {
    return (
      <View
        style={[
          styles.centerScreen,
          { backgroundColor: colors.bg, paddingTop: insets.top + 12 },
        ]}
      >
        <ActivityIndicator color={colors.accent} />
        <Text style={[styles.stateText, { color: colors.textMuted }]}>
          Chargement des budgets…
        </Text>
      </View>
    );
  }

  if (tripsError) {
    return (
      <View
        style={[
          styles.centerScreen,
          { backgroundColor: colors.bg, paddingTop: insets.top + 12 },
        ]}
      >
        <Ionicons name="cloud-offline-outline" size={40} color={colors.danger} />
        <Text style={[styles.emptyTitle, { color: colors.text }]}>
          Impossible de charger vos voyages
        </Text>
        <Text style={[styles.stateText, { color: colors.textMuted }]}>
          Vérifiez votre connexion puis réessayez.
        </Text>
        <Button
          title="Réessayer"
          icon="refresh-outline"
          onPress={reloadTrips}
          style={styles.retryBtn}
        />
      </View>
    );
  }

  if (!trip) {
    return (
      <View
        style={[
          styles.container,
          { backgroundColor: colors.bg, paddingTop: insets.top + 12 },
        ]}
      >
        <View style={styles.headerRow}>
          {navigation?.canGoBack() ? (
            <IconButton name="arrow-back" onPress={() => navigation.goBack()} />
          ) : null}
          <View style={{ flex: 1 }}>
            <Text style={[styles.header, { color: colors.text }]}>Budget</Text>
            <Text style={[styles.subHeader, { color: colors.textMuted }]}>
              Gérez le budget de chaque voyage
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.noTripCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={[styles.noTripIcon, { backgroundColor: colors.accentSoft }]}>
            <Ionicons name="wallet-outline" size={30} color={colors.accentSoftText} />
          </View>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            Aucun voyage sélectionné
          </Text>
          <Text style={[styles.stateText, { color: colors.textMuted }]}>
            Créez d’abord un voyage pour suivre son budget et synchroniser automatiquement
            les dépenses de son itinéraire.
          </Text>
          <Button
            title="Créer un voyage"
            icon="add"
            onPress={() => navigation.navigate('CreateTrip')}
            style={styles.createTripBtn}
          />
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.bg, paddingTop: insets.top + 12 },
      ]}
    >
      <View style={styles.headerRow}>
        {navigation?.canGoBack() ? (
          <IconButton name="arrow-back" onPress={() => navigation.goBack()} />
        ) : null}
        <View style={{ flex: 1 }}>
          <Text style={[styles.header, { color: colors.text }]}>{trip ? trip.title : 'Budget'}</Text>
          <Text style={[styles.subHeader, { color: colors.textMuted }]}>
            Sélectionnez un voyage pour gérer ses dépenses
          </Text>
        </View>

        <Pressable
          onPress={() =>
            navigation.navigate('TripItinerary', { tripId: trip.id })
          }
          accessibilityRole="button"
          style={[styles.itineraryLinkBtn, { backgroundColor: colors.accentSoft }]}
        >
          <Ionicons name="map-outline" size={16} color={colors.accentSoftText} />
          <Text style={[styles.itineraryLinkText, { color: colors.accentSoftText }]}>
            Itinéraire
          </Text>
        </Pressable>
      </View>

      {/* Sélecteur de voyage */}
      <View style={styles.tripSelectorSection}>
        <Text style={[styles.selectorLabel, { color: colors.textMuted }]}>
          VOYAGE SÉLECTIONNÉ ({trips.length})
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tripChipsRow}
        >
          {trips.map((trip) => {
            const active = trip.id === selectedTripId;
            const tripSpent = getTripTotalSpent(trip);
            const tripBudget = getTripBudgetNumber(trip);
            return (
              <TouchableOpacity
                key={trip.id}
                onPress={() => {
                  setSelectedTripId(trip.id);
                  setActiveFilter('Toutes');
                }}
                activeOpacity={0.8}
                style={[
                  styles.tripChip,
                  {
                    backgroundColor: active ? colors.accent : colors.card,
                    borderColor: active ? colors.accent : colors.border,
                  },
                ]}
              >
                <View style={styles.tripChipTop}>
                  <Ionicons
                    name="airplane-outline"
                    size={14}
                    color={active ? '#FFFFFF' : colors.accent}
                  />
                  <Text
                    style={[
                      styles.tripChipTitle,
                      { color: active ? '#FFFFFF' : colors.text },
                    ]}
                    numberOfLines={1}
                  >
                    {trip.title || 'Voyage sans titre'}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.tripChipSub,
                    { color: active ? 'rgba(255,255,255,0.85)' : colors.textMuted },
                  ]}
                  numberOfLines={1}
                >
                  {tripSpent.toFixed(0)}
                  {tripBudget > 0 ? ` / ${tripBudget.toFixed(0)}` : ''} DH
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filteredExpenses}
        keyExtractor={(item) => item.id}
        renderItem={renderExpense}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <>
            <View
              style={[
                styles.summaryCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View style={styles.tripBannerRow}>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[styles.selectedTripName, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {trip.title || 'Voyage sans titre'}
                  </Text>
                  <Text style={[styles.selectedTripDates, { color: colors.textMuted }]}>
                    {formatTripDateRange(trip.startDate, trip.endDate)}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.percentBadge,
                    {
                      color: remaining < 0 ? colors.danger : colors.accentSoftText,
                      backgroundColor:
                        remaining < 0 ? `${colors.danger}20` : colors.accentSoft,
                    },
                  ]}
                >
                  {numericLimit > 0 ? `${percent}% utilisé` : 'Sans plafond'}
                </Text>
              </View>

              <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>
                Budget prévu pour ce voyage (DH)
              </Text>
              <TextInput
                style={[
                  styles.limitInput,
                  { color: colors.text, borderColor: colors.border },
                ]}
                keyboardType="numeric"
                value={tripBudgetLimit}
                onChangeText={(val) => setBudgetLimit(val, trip.id)}
                placeholder="Ex: 5000"
                placeholderTextColor={colors.textMuted}
              />

              <View style={styles.statsRow}>
                <View>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>Dépensé</Text>
                  <Text style={[styles.statValue, { color: colors.accent }]}>
                    {totalSpent.toFixed(0)} DH
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                    {numericLimit === 0
                      ? 'Budget non défini'
                      : remaining < 0
                        ? 'Dépassement'
                        : 'Restant'}
                  </Text>
                  <Text
                    style={[
                      styles.statValue,
                      {
                        color:
                          numericLimit === 0
                            ? colors.textMuted
                            : remaining < 0
                              ? colors.danger
                              : colors.success,
                      },
                    ]}
                  >
                    {numericLimit === 0 ? '—' : `${Math.abs(remaining).toFixed(0)} DH`}
                  </Text>
                </View>
              </View>

              <View style={[styles.progressBg, { backgroundColor: colors.inputBg }]}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${progress * 100}%`,
                      backgroundColor: remaining < 0 ? colors.danger : colors.accent,
                    },
                  ]}
                />
              </View>
            </View>

            <View
              style={[
                styles.breakdownCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Répartition par catégorie
              </Text>
              {breakdownByCategory.map((cat) => (
                <View key={cat.id} style={styles.breakdownRow}>
                  <View style={styles.breakdownLabelRow}>
                    <Ionicons name={cat.icon} size={15} color={cat.color} />
                    <Text style={[styles.breakdownName, { color: colors.text }]}>
                      {cat.id}
                    </Text>
                  </View>
                  <View style={[styles.miniBarBg, { backgroundColor: colors.inputBg }]}>
                    <View
                      style={[
                        styles.miniBarFill,
                        { width: `${cat.ratio * 100}%`, backgroundColor: cat.color },
                      ]}
                    />
                  </View>
                  <Text style={[styles.breakdownSum, { color: colors.textMuted }]}>
                    {cat.sum.toFixed(0)} DH
                  </Text>
                </View>
              ))}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filtersRow}
              style={styles.filtersScroll}
            >
              {['Toutes', ...BUDGET_CATEGORIES.map((c) => c.id)].map((catName) => {
                const active = activeFilter === catName;
                return (
                  <TouchableOpacity
                    key={catName}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active ? colors.accent : colors.card,
                        borderColor: active ? colors.accent : colors.border,
                      },
                    ]}
                    onPress={() => setActiveFilter(catName)}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        { color: active ? '#FFFFFF' : colors.text },
                      ]}
                    >
                      {catName}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 8 }]}>
              Historique ({filteredExpenses.length})
            </Text>
          </>
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="wallet-outline" size={44} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              Aucune dépense pour ce voyage
            </Text>
            <Text style={[styles.emptySub, { color: colors.textMuted }]}>
              Appuyez sur « + » pour enregistrer une dépense ou ajoutez un coût dans
              l’itinéraire du voyage.
            </Text>
          </View>
        }
      />

      <TouchableOpacity
        style={[styles.fabBottom, { backgroundColor: colors.accent }]}
        onPress={openAddModal}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={28} color="#FFFFFF" />
      </TouchableOpacity>

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {editingId ? 'Modifier la dépense' : 'Nouvelle dépense'}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.modalTripNote, { color: colors.accent }]}>
              Voyage : {trip.title || 'Voyage sans titre'}
            </Text>

            {error ? (
              <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
            ) : null}

            <Text style={[styles.label, { color: colors.textMuted }]}>Catégorie</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.typesRow}
            >
              {BUDGET_CATEGORIES.map((c) => {
                const selected = category === c.id;
                return (
                  <TouchableOpacity
                    key={c.id}
                    style={[
                      styles.catSelectChip,
                      {
                        backgroundColor: selected ? c.color : colors.inputBg,
                        borderColor: selected ? c.color : colors.border,
                      },
                    ]}
                    onPress={() => setCategory(c.id)}
                  >
                    <Ionicons
                      name={c.icon}
                      size={16}
                      color={selected ? '#FFFFFF' : colors.textMuted}
                    />
                    <Text
                      style={[
                        styles.catSelectText,
                        { color: selected ? '#FFFFFF' : colors.text },
                      ]}
                    >
                      {c.id}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={[styles.label, { color: colors.textMuted }]}>Description *</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.inputBg,
                  color: colors.text,
                  borderColor: colors.border,
                },
              ]}
              placeholder="Ex: Billet ONCF"
              placeholderTextColor={colors.textMuted}
              value={label}
              onChangeText={setLabel}
            />

            <Text style={[styles.label, { color: colors.textMuted }]}>Montant (DH) *</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.inputBg,
                  color: colors.text,
                  borderColor: colors.border,
                },
              ]}
              placeholder="Ex: 250"
              placeholderTextColor={colors.textMuted}
              keyboardType="numeric"
              value={amount}
              onChangeText={setAmount}
            />

            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: colors.accent }]}
              onPress={handleSaveExpense}
            >
              <Text style={styles.saveBtnText}>
                {editingId ? 'Enregistrer' : 'Ajouter la dépense'}
              </Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16 },
  centerScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  header: { fontSize: 26, fontWeight: '700' },
  subHeader: { fontSize: 13, marginTop: 2 },
  itineraryLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  itineraryLinkText: {
    fontSize: 13,
    fontWeight: '700',
  },
  tripSelectorSection: {
    marginBottom: 12,
  },
  selectorLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  tripChipsRow: {
    gap: 8,
    paddingBottom: 2,
  },
  tripChip: {
    minWidth: 140,
    maxWidth: 200,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 3,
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
  noTripCard: {
    marginTop: 28,
    borderWidth: 1,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  noTripIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  createTripBtn: {
    marginTop: 8,
    alignSelf: 'stretch',
  },
  retryBtn: {
    marginTop: 8,
    minWidth: 150,
  },
  stateText: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  listContent: { paddingBottom: 100 },
  summaryCard: { borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 12 },
  tripBannerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 12,
  },
  selectedTripName: {
    fontSize: 16,
    fontWeight: '700',
  },
  selectedTripDates: {
    fontSize: 12,
    marginTop: 2,
  },
  summaryLabel: { fontSize: 12, fontWeight: '600', marginBottom: 2 },
  percentBadge: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  limitInput: {
    fontSize: 26,
    fontWeight: '700',
    borderBottomWidth: 1,
    paddingVertical: 4,
    marginBottom: 12,
  },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  statLabel: { fontSize: 12 },
  statValue: { fontSize: 18, fontWeight: '700', marginTop: 2 },
  progressBg: { height: 10, borderRadius: 5, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 5 },
  breakdownCard: { borderRadius: 16, borderWidth: 1, padding: 14, marginBottom: 14 },
  sectionTitle: { fontSize: 15, fontWeight: '700', marginBottom: 10 },
  breakdownRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 },
  breakdownLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, width: 95 },
  breakdownName: { fontSize: 13, fontWeight: '500' },
  miniBarBg: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  miniBarFill: { height: '100%', borderRadius: 3 },
  breakdownSum: { fontSize: 12, fontWeight: '600', width: 65, textAlign: 'right' },
  filtersScroll: { marginBottom: 12 },
  filtersRow: { gap: 8 },
  filterChip: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
  },
  filterText: { fontSize: 13, fontWeight: '600' },
  expenseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  catIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  expenseBody: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  expenseTitle: { fontSize: 15, fontWeight: '600', flexShrink: 1 },
  syncBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  syncBadgeText: { fontSize: 10, fontWeight: '700' },
  expenseMeta: { fontSize: 12, marginTop: 2 },
  expenseRight: { alignItems: 'flex-end', gap: 4 },
  expenseAmount: { fontSize: 15, fontWeight: '700' },
  emptyBox: { alignItems: 'center', marginTop: 24, paddingHorizontal: 20 },
  emptyTitle: { fontSize: 16, fontWeight: '700', marginTop: 8, textAlign: 'center' },
  emptySub: { fontSize: 13, textAlign: 'center', marginTop: 4, lineHeight: 18 },
  fabBottom: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  modalTitle: { fontSize: 18, fontWeight: '700' },
  modalTripNote: { fontSize: 12, fontWeight: '600', marginBottom: 8 },
  errorText: { fontSize: 13, marginBottom: 8, fontWeight: '600' },
  label: { fontSize: 12, fontWeight: '600', marginBottom: 6, marginTop: 10 },
  typesRow: { gap: 8, paddingBottom: 4 },
  catSelectChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  catSelectText: { fontSize: 13, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  saveBtn: {
    marginTop: 18,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
