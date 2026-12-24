import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ScrollView,
  StyleSheet,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { useTripPlanning } from '../context/TripPlanningContext';

const CATEGORIES = [
  { id: 'Transport', icon: 'airplane-outline', color: '#3B82F6' },
  { id: 'Hôtel', icon: 'bed-outline', color: '#10B981' },
  { id: 'Nourriture', icon: 'restaurant-outline', color: '#F97316' },
  { id: 'Activités', icon: 'ticket-outline', color: '#8B5CF6' },
  { id: 'Autre', icon: 'ellipsis-horizontal-circle-outline', color: '#64748B' },
];

export default function BudgetScreen() {
  const { theme } = useTheme();
  const isDark = theme.mode === 'dark';

  const {
    expenses,
    budgetLimit,
    setBudgetLimit,
    addExpense,
    updateExpense,
    deleteExpense,
  } = useTripPlanning();

  const colors = {
    bg: theme.background || (isDark ? '#0F172A' : '#F8FAFC'),
    card: theme.card || theme.tabBar || (isDark ? '#1E293B' : '#FFFFFF'),
    text: theme.text || (isDark ? '#F1F5F9' : '#0F172A'),
    textMuted: theme.textSecondary || (isDark ? '#94A3B8' : '#64748B'),
    border: theme.border || (isDark ? '#334155' : '#E2E8F0'),
    accent: theme.accent || '#2563EB',
    inputBg: isDark ? '#0F172A' : '#F1F5F9',
    danger: '#EF4444',
    success: '#10B981',
  };

  const [activeFilter, setActiveFilter] = useState('Toutes');
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Transport');
  const [error, setError] = useState('');

  const openAddModal = () => {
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
    setAmount(item.amount.toString());
    setCategory(item.category);
    setError('');
    setModalVisible(true);
  };

  const handleSaveExpense = () => {
    const parsedAmount = parseFloat(amount.replace(',', '.'));
    if (!label.trim()) {
      setError('Veuillez saisir un libellé.');
      return;
    }
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setError('Veuillez saisir un montant valide (> 0).');
      return;
    }

    if (editingId) {
      updateExpense(editingId, {
        label: label.trim(),
        amount: parsedAmount,
        category,
      });
    } else {
      addExpense({
        label: label.trim(),
        amount: parsedAmount,
        category,
      });
    }
    setModalVisible(false);
  };

  const handleDeleteExpense = (id) => {
    Alert.alert('Supprimer', 'Supprimer cette dépense ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => deleteExpense(id),
      },
    ]);
  };

  const totalSpent = useMemo(
    () => expenses.reduce((sum, item) => sum + item.amount, 0),
    [expenses]
  );

  const numericLimit = parseFloat(budgetLimit) || 0;
  const remaining = numericLimit - totalSpent;
  const progress = numericLimit > 0 ? Math.min(totalSpent / numericLimit, 1) : 0;
  const percent = numericLimit > 0 ? Math.round((totalSpent / numericLimit) * 100) : 0;

  const breakdownByCategory = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const sum = expenses
        .filter((e) => e.category === cat.id)
        .reduce((s, e) => s + e.amount, 0);
      const ratio = totalSpent > 0 ? sum / totalSpent : 0;
      return { ...cat, sum, ratio };
    });
  }, [expenses, totalSpent]);

  const filteredExpenses = useMemo(() => {
    if (activeFilter === 'Toutes') return expenses;
    return expenses.filter((e) => e.category === activeFilter);
  }, [expenses, activeFilter]);

  const getCatInfo = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[4];

  const renderExpense = ({ item }) => {
    const cat = getCatInfo(item.category);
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
              <View style={[styles.syncBadge, { backgroundColor: `${colors.accent}20` }]}>
                <Text style={[styles.syncBadgeText, { color: colors.accent }]}>
                  Itinéraire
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
            -{item.amount.toFixed(0)} DH
          </Text>
          <TouchableOpacity onPress={() => handleDeleteExpense(item.id)}>
            <Ionicons name="trash-outline" size={16} color={colors.danger} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.header, { color: colors.text }]}>Budget</Text>
          <Text style={[styles.subHeader, { color: colors.textMuted }]}>
            Suivez vos dépenses de voyage
          </Text>
        </View>
      </View>

      <FlatList
        data={filteredExpenses}
        keyExtractor={(item) => item.id}
        renderItem={renderExpense}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <>
            <View
              style={[
                styles.summaryCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View style={styles.limitRow}>
                <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>
                  Budget total (DH)
                </Text>
                <Text
                  style={[
                    styles.percentBadge,
                    {
                      color: remaining < 0 ? colors.danger : colors.accent,
                      backgroundColor:
                        remaining < 0 ? `${colors.danger}20` : `${colors.accent}20`,
                    },
                  ]}
                >
                  {percent}% utilisé
                </Text>
              </View>

              <TextInput
                style={[
                  styles.limitInput,
                  { color: colors.text, borderColor: colors.border },
                ]}
                keyboardType="numeric"
                value={budgetLimit}
                onChangeText={setBudgetLimit}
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
                    {remaining < 0 ? 'Dépassement' : 'Restant'}
                  </Text>
                  <Text
                    style={[
                      styles.statValue,
                      { color: remaining < 0 ? colors.danger : colors.success },
                    ]}
                  >
                    {Math.abs(remaining).toFixed(0)} DH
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
              {['Toutes', ...CATEGORIES.map((c) => c.id)].map((catName) => {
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
              Aucune dépense ici
            </Text>
            <Text style={[styles.emptySub, { color: colors.textMuted }]}>
              Appuyez sur « + » pour enregistrer une dépense.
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

            {error ? <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text> : null}

            <Text style={[styles.label, { color: colors.textMuted }]}>Catégorie</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.typesRow}
            >
              {CATEGORIES.map((c) => {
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
                { backgroundColor: colors.inputBg, color: colors.text, borderColor: colors.border },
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
                { backgroundColor: colors.inputBg, color: colors.text, borderColor: colors.border },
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
  container: { flex: 1, paddingTop: 50, paddingHorizontal: 16 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  header: { fontSize: 28, fontWeight: '700' },
  subHeader: { fontSize: 13, marginTop: 2 },
  listContent: { paddingBottom: 100 },
  summaryCard: { borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 12 },
  limitRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryLabel: { fontSize: 13, fontWeight: '600' },
  percentBadge: { fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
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
  breakdownSum: { fontSize: 12, fontWeight: '600', width: 60, textAlign: 'right' },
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
  emptyBox: { alignItems: 'center', marginTop: 30, paddingHorizontal: 20 },
  emptyTitle: { fontSize: 15, fontWeight: '700', marginTop: 10 },
  emptySub: { fontSize: 13, textAlign: 'center', marginTop: 4 },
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
    marginBottom: 12,
  },
  modalTitle: { fontSize: 18, fontWeight: '700' },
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