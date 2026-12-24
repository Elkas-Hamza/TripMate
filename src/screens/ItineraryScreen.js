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
import DateTimePicker from '@react-native-community/datetimepicker';
import { useTheme } from '../theme/ThemeContext';
import { useTripPlanning } from '../context/TripPlanningContext';
import LocationPickerModal from '../components/LocationPickerModal';

const ACTIVITY_TYPES = [
  { id: 'visit', label: 'Visite', icon: 'camera-outline', color: '#3B82F6' },
  { id: 'food', label: 'Resto', icon: 'restaurant-outline', color: '#F97316' },
  { id: 'transport', label: 'Transport', icon: 'car-outline', color: '#8B5CF6' },
  { id: 'hotel', label: 'Hôtel', icon: 'bed-outline', color: '#10B981' },
  { id: 'leisure', label: 'Loisirs', icon: 'sparkles-outline', color: '#EC4899' },
];

// Convertir "09:30 AM" ou "02:15 PM" en minutes pour trier correctement
const parseTimeToMinutes = (timeStr) => {
  if (!timeStr) return 0;
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return 0;
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const period = match[3].toUpperCase();
  if (period === 'PM' && hours !== 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;
  return hours * 60 + minutes;
};

export default function ItineraryScreen() {
  const { theme } = useTheme();
  const isDark = theme.mode === 'dark';

  const {
    days,
    setDays,
    startDate,
    setStartDate,
    activities,
    addActivity,
    updateActivity,
    deleteActivity,
    toggleActivityCompleted,
    deleteDayAndActivities,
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

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedDay, setSelectedDay] = useState(days[0] || 1);
  const [modalVisible, setModalVisible] = useState(false);
  const [mapPickerVisible, setMapPickerVisible] = useState(false);
  const [editingId, setEditingId] = useState(null);

  // Formulaire
  const [timeInput, setTimeInput] = useState('');
  const [period, setPeriod] = useState('AM');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [cost, setCost] = useState('');
  const [notes, setNotes] = useState('');
  const [type, setType] = useState('visit');
  const [error, setError] = useState('');

  const getDateForDay = (dayNumber) => {
    const d = new Date(startDate);
    d.setDate(d.getDate() + (dayNumber - 1));
    return d;
  };

  const formatShortDate = (date) => {
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  };

  const formatFullDate = (date) => {
    return date.toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  const onChangeStartDate = (event, date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }
    if (date) {
      setStartDate(date);
    }
  };

  const openAddModal = () => {
    setEditingId(null);
    setTimeInput('');
    setPeriod('AM');
    setTitle('');
    setLocation('');
    setCost('');
    setNotes('');
    setType('visit');
    setError('');
    setModalVisible(true);
  };

  const openEditModal = (item) => {
    setEditingId(item.id);
    const match = item.time?.match(/^(\d{1,2}:\d{2})\s*(AM|PM)$/i);
    if (match) {
      setTimeInput(match[1]);
      setPeriod(match[2].toUpperCase());
    } else {
      setTimeInput(item.time || '');
      setPeriod('AM');
    }
    setTitle(item.title);
    setLocation(item.location || '');
    setCost(item.cost ? String(item.cost) : '');
    setNotes(item.notes || '');
    setType(item.type || 'visit');
    setError('');
    setModalVisible(true);
  };

  // Auto-format HH:MM et blocage des valeurs invalides en temps réel
  const handleTimeChange = (text) => {
    const digits = text.replace(/\D/g, '').slice(0, 4);

    if (digits.length === 0) {
      setTimeInput('');
      return;
    }

    // Si l'utilisateur commence par 2..9 (ex: 9 pour 09:30), ajoute un 0 devant automatiquement
    if (digits.length === 1 && parseInt(digits, 10) >= 2) {
      setTimeInput(`0${digits}:`);
      return;
    }

    // Bloquer 00 et 13..99
    if (digits.length >= 2) {
      const h = parseInt(digits.slice(0, 2), 10);
      if (h === 0 || h > 12) return;
    }

    // Bloquer les minutes > 59
    if (digits.length >= 3 && parseInt(digits[2], 10) > 5) return;
    if (digits.length === 4 && parseInt(digits.slice(2, 4), 10) > 59) return;

    if (digits.length <= 2) {
      setTimeInput(digits);
    } else {
      setTimeInput(`${digits.slice(0, 2)}:${digits.slice(2)}`);
    }
    setError('');
  };

  const handleSaveActivity = () => {
    const cleanTime = timeInput.trim();
    const cleanTitle = title.trim();

    if (!cleanTime || !cleanTitle) {
      setError('Veuillez saisir une heure et un titre.');
      return;
    }

    const match = cleanTime.match(/^(\d{1,2}):(\d{2})$/);
    if (!match) {
      setError('Format invalide (ex: 09:30 ou 02:15).');
      return;
    }
    const h = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    if (h < 1 || h > 12 || m < 0 || m > 59) {
      setError('Heure entre 01:00 et 12:59 (choisissez AM ou PM).');
      return;
    }

    const cleanCost = cost.trim().replace(',', '.');
    const parsedCost = cleanCost ? parseFloat(cleanCost) : null;
    if (cleanCost && (isNaN(parsedCost) || parsedCost < 0)) {
      setError('Le coût doit être un nombre positif.');
      return;
    }

    const formattedTime = `${h.toString().padStart(2, '0')}:${m
      .toString()
      .padStart(2, '0')} ${period}`;

    const payload = {
      day: selectedDay,
      time: formattedTime,
      title: cleanTitle,
      location: location.trim(),
      cost: parsedCost && parsedCost > 0 ? parsedCost : null,
      notes: notes.trim(),
      type,
    };

    if (editingId) {
      updateActivity(editingId, payload);
    } else {
      addActivity(payload);
    }

    setModalVisible(false);
  };

  const handleDeleteActivity = (id) => {
    Alert.alert(
      'Supprimer',
      'Supprimer cette activité (et la dépense associée dans Budget si elle existe) ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => deleteActivity(id),
        },
      ]
    );
  };

  const handleAddDay = () => {
    const nextDay = days.length > 0 ? Math.max(...days) + 1 : 1;
    setDays([...days, nextDay]);
    setSelectedDay(nextDay);
  };

  const handleDeleteDay = (dayToDelete) => {
    if (days.length <= 1) {
      Alert.alert('Action impossible', 'Vous devez garder au moins un jour.');
      return;
    }
    Alert.alert(
      `Supprimer le Jour ${dayToDelete}`,
      'Toutes les activités de ce jour et leurs dépenses liées seront supprimées.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => {
            const remaining = days.filter((d) => d !== dayToDelete);
            deleteDayAndActivities(dayToDelete);
            if (selectedDay === dayToDelete) setSelectedDay(remaining[0]);
          },
        },
      ]
    );
  };

  const dayActivities = useMemo(
    () =>
      activities
        .filter((item) => item.day === selectedDay)
        .sort((a, b) => parseTimeToMinutes(a.time) - parseTimeToMinutes(b.time)),
    [activities, selectedDay]
  );

  const completedCount = dayActivities.filter((a) => a.completed).length;

  const getTypeInfo = (typeId) =>
    ACTIVITY_TYPES.find((t) => t.id === typeId) || ACTIVITY_TYPES[0];

  const renderItem = ({ item }) => {
    const typeInfo = getTypeInfo(item.type);
    return (
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
          item.completed && { opacity: 0.65 },
        ]}
      >
        <View style={styles.timeCol}>
          <Text style={[styles.timeText, { color: colors.accent }]}>{item.time}</Text>
          <View style={[styles.timelineDot, { backgroundColor: typeInfo.color }]} />
          <View style={[styles.timelineLine, { backgroundColor: colors.border }]} />
        </View>

        <TouchableOpacity
          style={styles.cardBody}
          onPress={() => openEditModal(item)}
          activeOpacity={0.7}
        >
          <View style={styles.cardTopRow}>
            <View style={styles.badgesRow}>
              <View style={[styles.typeBadge, { backgroundColor: `${typeInfo.color}20` }]}>
                <Ionicons name={typeInfo.icon} size={12} color={typeInfo.color} />
                <Text style={[styles.typeBadgeText, { color: typeInfo.color }]}>
                  {typeInfo.label}
                </Text>
              </View>

              {item.cost ? (
                <View style={[styles.costBadge, { backgroundColor: `${colors.success}20` }]}>
                  <Ionicons name="wallet-outline" size={11} color={colors.success} />
                  <Text style={[styles.costBadgeText, { color: colors.success }]}>
                    {item.cost} DH
                  </Text>
                </View>
              ) : null}
            </View>

            <TouchableOpacity onPress={() => toggleActivityCompleted(item.id)}>
              <Ionicons
                name={item.completed ? 'checkmark-circle' : 'ellipse-outline'}
                size={22}
                color={item.completed ? colors.success : colors.textMuted}
              />
            </TouchableOpacity>
          </View>

          <Text
            style={[
              styles.cardTitle,
              { color: colors.text },
              item.completed && styles.completedText,
            ]}
          >
            {item.title}
          </Text>

          {item.location ? (
            <View style={styles.metaRow}>
              <Ionicons name="location-outline" size={14} color={colors.textMuted} />
              <Text style={[styles.metaText, { color: colors.textMuted }]}>
                {item.location}
              </Text>
            </View>
          ) : null}

          {item.notes ? (
            <Text style={[styles.notesText, { color: colors.textMuted }]} numberOfLines={2}>
              {item.notes}
            </Text>
          ) : null}

          <View style={styles.cardActions}>
            <TouchableOpacity style={styles.actionBtn} onPress={() => openEditModal(item)}>
              <Ionicons name="create-outline" size={15} color={colors.accent} />
              <Text style={[styles.actionText, { color: colors.accent }]}>Modifier</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => handleDeleteActivity(item.id)}
            >
              <Ionicons name="trash-outline" size={15} color={colors.danger} />
              <Text style={[styles.actionText, { color: colors.danger }]}>Supprimer</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* En-tête + Date de départ */}
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.header, { color: colors.text }]}>Itinéraire</Text>
          <TouchableOpacity
            style={styles.startDateBtn}
            onPress={() => setShowDatePicker(true)}
          >
            <Ionicons name="calendar-outline" size={15} color={colors.accent} />
            <Text style={[styles.startDateText, { color: colors.accent }]}>
              Départ : {formatShortDate(startDate)} {startDate.getFullYear()}
            </Text>
            <Ionicons name="chevron-down" size={14} color={colors.accent} />
          </TouchableOpacity>
        </View>
      </View>

      {showDatePicker && (
        <View
          style={[
            styles.datePickerBox,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <DateTimePicker
            value={startDate}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={onChangeStartDate}
          />
          {Platform.OS === 'ios' && (
            <TouchableOpacity
              style={[styles.okTimeBtn, { backgroundColor: colors.accent }]}
              onPress={() => setShowDatePicker(false)}
            >
              <Text style={styles.okTimeBtnText}>OK</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Sélecteur de jours horizontal (appui long pour supprimer) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.daysScroll}
        contentContainerStyle={styles.daysRow}
      >
        {days.map((day) => {
          const active = selectedDay === day;
          const count = activities.filter((a) => a.day === day).length;
          const dayDate = getDateForDay(day);
          return (
            <TouchableOpacity
              key={day}
              style={[
                styles.dayChip,
                {
                  backgroundColor: active ? colors.accent : colors.card,
                  borderColor: active ? colors.accent : colors.border,
                },
              ]}
              onPress={() => setSelectedDay(day)}
              onLongPress={() => handleDeleteDay(day)}
            >
              <View>
                <Text style={[styles.dayText, { color: active ? '#FFFFFF' : colors.text }]}>
                  Jour {day}
                </Text>
                <Text
                  style={[
                    styles.dayDateText,
                    { color: active ? 'rgba(255,255,255,0.85)' : colors.textMuted },
                  ]}
                >
                  {formatShortDate(dayDate)}
                </Text>
              </View>
              <View
                style={[
                  styles.dayCountBadge,
                  {
                    backgroundColor: active ? 'rgba(255,255,255,0.25)' : colors.inputBg,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.dayCountText,
                    { color: active ? '#FFFFFF' : colors.textMuted },
                  ]}
                >
                  {count}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}

        <TouchableOpacity
          style={[styles.addDayChip, { borderColor: colors.accent }]}
          onPress={handleAddDay}
        >
          <Ionicons name="add" size={16} color={colors.accent} />
          <Text style={[styles.addDayText, { color: colors.accent }]}>Jour</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Résumé du jour avec date complète */}
      <View
        style={[
          styles.summaryBanner,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View>
          <Text style={[styles.summaryDateTitle, { color: colors.text }]}>
            {formatFullDate(getDateForDay(selectedDay))}
          </Text>
          <Text style={[styles.summarySub, { color: colors.textMuted }]}>
            {dayActivities.length} activité{dayActivities.length > 1 ? 's' : ''} •{' '}
            {completedCount}/{dayActivities.length} terminée{completedCount > 1 ? 's' : ''}
          </Text>
        </View>
      </View>

      {/* Liste des activités */}
      <FlatList
        data={dayActivities}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="map-outline" size={48} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              Rien de prévu pour le Jour {selectedDay}
            </Text>
            <Text style={[styles.emptySub, { color: colors.textMuted }]}>
              Appuyez sur « + » pour ajouter une visite, un restaurant ou un transport.
            </Text>
          </View>
        }
      />

      {/* Bouton + flottant en bas à droite */}
      <TouchableOpacity
        style={[styles.fabBottom, { backgroundColor: colors.accent }]}
        onPress={openAddModal}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={28} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Modal Ajout / Modification */}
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
                {editingId
                  ? 'Modifier l’activité'
                  : `Jour ${selectedDay} • ${formatShortDate(getDateForDay(selectedDay))}`}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {error ? <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text> : null}

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={[styles.label, { color: colors.textMuted }]}>Catégorie</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.typesRow}
              >
                {ACTIVITY_TYPES.map((t) => {
                  const selected = type === t.id;
                  return (
                    <TouchableOpacity
                      key={t.id}
                      style={[
                        styles.typeSelectChip,
                        {
                          backgroundColor: selected ? t.color : colors.inputBg,
                          borderColor: selected ? t.color : colors.border,
                        },
                      ]}
                      onPress={() => setType(t.id)}
                    >
                      <Ionicons
                        name={t.icon}
                        size={16}
                        color={selected ? '#FFFFFF' : colors.textMuted}
                      />
                      <Text
                        style={[
                          styles.typeSelectText,
                          { color: selected ? '#FFFFFF' : colors.text },
                        ]}
                      >
                        {t.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Heure (clavier numérique auto-formaté) + AM / PM */}
              <Text style={[styles.label, { color: colors.textMuted }]}>Heure *</Text>
              <View style={styles.timeRow}>
                <TextInput
                  style={[
                    styles.input,
                    styles.timeInput,
                    {
                      backgroundColor: colors.inputBg,
                      color: colors.text,
                      borderColor: colors.border,
                    },
                  ]}
                  placeholder="Ex: 09:30"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="number-pad"
                  maxLength={5}
                  value={timeInput}
                  onChangeText={handleTimeChange}
                />

                <View
                  style={[
                    styles.periodSwitch,
                    { backgroundColor: colors.inputBg, borderColor: colors.border },
                  ]}
                >
                  {['AM', 'PM'].map((p) => {
                    const active = period === p;
                    return (
                      <TouchableOpacity
                        key={p}
                        style={[
                          styles.periodBtn,
                          active && { backgroundColor: colors.accent },
                        ]}
                        onPress={() => setPeriod(p)}
                      >
                        <Text
                          style={[
                            styles.periodText,
                            { color: active ? '#FFFFFF' : colors.textMuted },
                          ]}
                        >
                          {p}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <Text style={[styles.label, { color: colors.textMuted }]}>Titre *</Text>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: colors.inputBg, color: colors.text, borderColor: colors.border },
                ]}
                placeholder="Ex: Visite de la médina"
                placeholderTextColor={colors.textMuted}
                value={title}
                onChangeText={setTitle}
              />

              <Text style={[styles.label, { color: colors.textMuted }]}>
                Coût estimé (DH) — synchronisé avec Budget
              </Text>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: colors.inputBg, color: colors.text, borderColor: colors.border },
                ]}
                placeholder="Optionnel (ex: 150)"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
                value={cost}
                onChangeText={setCost}
              />

              {/* Sélecteur de lieu via carte interactive + recherche (fix iOS double modal) */}
              <Text style={[styles.label, { color: colors.textMuted }]}>Lieu</Text>
              <TouchableOpacity
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.inputBg,
                    borderColor: colors.border,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  },
                ]}
                onPress={() => {
                  setModalVisible(false);
                  setTimeout(() => setMapPickerVisible(true), 250);
                }}
              >
                <Text
                  style={{
                    color: location ? colors.text : colors.textMuted,
                    fontSize: 14,
                    flex: 1,
                    marginRight: 8,
                  }}
                  numberOfLines={1}
                >
                  {location ? location : 'Choisir sur la carte ou rechercher...'}
                </Text>
                <Ionicons name="map-outline" size={20} color={colors.accent} />
              </TouchableOpacity>

              <Text style={[styles.label, { color: colors.textMuted }]}>Notes</Text>
              <TextInput
                style={[
                  styles.input,
                  styles.textArea,
                  { backgroundColor: colors.inputBg, color: colors.text, borderColor: colors.border },
                ]}
                placeholder="Détails, numéro de réservation..."
                placeholderTextColor={colors.textMuted}
                value={notes}
                onChangeText={setNotes}
                multiline
              />

              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: colors.accent }]}
                onPress={handleSaveActivity}
              >
                <Text style={styles.saveBtnText}>
                  {editingId ? 'Enregistrer les modifications' : 'Ajouter à l’itinéraire'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal Carte interactive (réouverture automatique du formulaire au retour) */}
      <LocationPickerModal
        visible={mapPickerVisible}
        onClose={() => {
          setMapPickerVisible(false);
          setTimeout(() => setModalVisible(true), 250);
        }}
        onSelectLocation={(picked) => {
          setLocation(picked.shortLabel);
          setMapPickerVisible(false);
          setTimeout(() => setModalVisible(true), 250);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 50, paddingHorizontal: 16 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  header: { fontSize: 28, fontWeight: '700' },
  startDateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  startDateText: { fontSize: 13, fontWeight: '600' },
  datePickerBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 8,
    marginBottom: 12,
  },
  daysScroll: { flexGrow: 0, marginBottom: 12 },
  daysRow: { gap: 8, paddingVertical: 2 },
  dayChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    gap: 8,
  },
  dayText: { fontSize: 13, fontWeight: '700' },
  dayDateText: { fontSize: 11, marginTop: 1 },
  dayCountBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10 },
  dayCountText: { fontSize: 11, fontWeight: '700' },
  addDayChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderStyle: 'dashed',
    gap: 4,
  },
  addDayText: { fontSize: 13, fontWeight: '600' },
  summaryBanner: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  summaryDateTitle: { fontSize: 14, fontWeight: '700', textTransform: 'capitalize' },
  summarySub: { fontSize: 12, marginTop: 2 },
  list: { paddingBottom: 100 },
  card: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 12,
    padding: 12,
  },
  timeCol: { alignItems: 'center', width: 62, marginRight: 10 },
  timeText: { fontSize: 11, fontWeight: '700', marginBottom: 6, textAlign: 'center' },
  timelineDot: { width: 10, height: 10, borderRadius: 5 },
  timelineLine: { width: 2, flex: 1, marginTop: 4 },
  cardBody: { flex: 1 },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  badgesRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  typeBadgeText: { fontSize: 11, fontWeight: '700' },
  costBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  costBadgeText: { fontSize: 11, fontWeight: '700' },
  cardTitle: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  completedText: { textDecorationLine: 'line-through' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 },
  metaText: { fontSize: 13 },
  notesText: { fontSize: 12, fontStyle: 'italic', marginBottom: 6 },
  cardActions: { flexDirection: 'row', gap: 16, marginTop: 6 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actionText: { fontSize: 12, fontWeight: '600' },
  emptyBox: { alignItems: 'center', marginTop: 60, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '700', marginTop: 12 },
  emptySub: { fontSize: 13, textAlign: 'center', marginTop: 6 },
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
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: { fontSize: 18, fontWeight: '700' },
  errorText: { fontSize: 13, marginBottom: 10, fontWeight: '600' },
  label: { fontSize: 12, fontWeight: '600', marginBottom: 6, marginTop: 10 },
  typesRow: { gap: 8, paddingBottom: 4 },
  typeSelectChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  typeSelectText: { fontSize: 13, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  timeRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  timeInput: { flex: 1 },
  periodSwitch: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 10,
    padding: 3,
  },
  periodBtn: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 7,
  },
  periodText: { fontSize: 13, fontWeight: '700' },
  okTimeBtn: {
    alignSelf: 'flex-end',
    marginTop: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
  },
  okTimeBtnText: { color: '#FFFFFF', fontWeight: '600', fontSize: 13 },
  textArea: { minHeight: 70, textAlignVertical: 'top' },
  saveBtn: {
    marginTop: 18,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});