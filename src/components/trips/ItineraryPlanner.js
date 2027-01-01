import React, { useMemo, useState } from 'react';
import {
  Alert,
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
import { useTheme } from '../../theme/ThemeContext';
import LocationPickerModal from '../LocationPickerModal';
import {
  ACTIVITY_TYPES,
  formatFullDate,
  formatShortDate,
  getActivityTypeInfo,
  getDateForTripDay,
  getDestinationLabel,
  getZoneForDay,
  parseTimeToMinutes,
} from '../../utils/tripPlanning';

function parseCoordinate(value) {
  if (value === null || value === undefined || value === '') return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function parseActivityCoordinates(item) {
  const latitude = parseCoordinate(item?.latitude);
  const longitude = parseCoordinate(item?.longitude);
  if (latitude === null || longitude === null) return { latitude: null, longitude: null };
  if (latitude === 0 && longitude === 0) return { latitude: null, longitude: null };
  return { latitude, longitude };
}


function normalizePlaceText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLocaleLowerCase('fr');
}

function findDestinationForLabel(destinations, label) {
  const safeDests = Array.isArray(destinations) ? destinations : [];
  const normalizedTarget = normalizePlaceText(label);
  if (normalizedTarget) {
    const match = safeDests.find((dest) => {
      const candidates = [dest?.name, dest?.city, dest?.place, dest?.displayName]
        .map(normalizePlaceText)
        .filter(Boolean);
      return candidates.some(
        (cand) => cand === normalizedTarget || cand.includes(normalizedTarget) || normalizedTarget.includes(cand)
      );
    });
    if (match) return match;
  }
  return null;
}

export default function ItineraryPlanner({
  days = [1],
  startDate,
  destinations = [],
  dayZones = {},
  activities = [],
  budgetLimit = '',
  selectedDay: controlledSelectedDay,
  onSelectDay,
  onChangeDayZone,
  onAddActivity,
  onUpdateActivity,
  onDeleteActivity,
  onToggleCompleted,
  onAddDay,
  onDeleteDay,
  embedded = false,
  showAddButtonInline = true,
}) {
  const { theme } = useTheme();
  const isDark = theme.mode === 'dark';

  const colors = {
    bg: theme.background,
    card: theme.surface || theme.tabBar,
    text: theme.text,
    textMuted: theme.textSecondary,
    border: theme.border,
    accent: theme.accent,
    accentSoft: theme.accentSoft,
    accentSoftText: theme.accentSoftText,
    inputBg: isDark ? '#0E1014' : '#F3F4F6',
    danger: theme.danger || '#EF4444',
    success: theme.success || '#10B981',
  };

  const safeDays = useMemo(
    () => (Array.isArray(days) && days.length > 0 ? days : [1]),
    [days]
  );

  const [internalSelectedDay, setInternalSelectedDay] = useState(safeDays[0]);
  const rawSelectedDay =
    controlledSelectedDay !== undefined ? controlledSelectedDay : internalSelectedDay;
  const selectedDay = safeDays.includes(rawSelectedDay) ? rawSelectedDay : safeDays[0];

  const setSelectedDay = (day) => {
    if (onSelectDay) {
      onSelectDay(day);
    } else {
      setInternalSelectedDay(day);
    }
  };

  // Modales activité & carte
  const [modalVisible, setModalVisible] = useState(false);
  const [mapPickerVisible, setMapPickerVisible] = useState(false);
  const [mapPickerTarget, setMapPickerTarget] = useState('activity'); // 'activity' | 'zone'
  const [editingId, setEditingId] = useState(null);

  // Modale zone du jour
  const [zoneModalVisible, setZoneModalVisible] = useState(false);
  const [customZoneInput, setCustomZoneInput] = useState('');

  // Formulaire activité
  const [timeInput, setTimeInput] = useState('');
  const [period, setPeriod] = useState('AM');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState(null);
  const [longitude, setLongitude] = useState(null);
  const [cost, setCost] = useState('');
  const [notes, setNotes] = useState('');
  const [type, setType] = useState('visit');
  const [error, setError] = useState('');

  const destinationLabels = useMemo(() => {
    const unique = [];
    (Array.isArray(destinations) ? destinations : []).forEach((dest) => {
      const label = getDestinationLabel(dest);
      if (label && !unique.includes(label)) {
        unique.push(label);
      }
    });
    return unique;
  }, [destinations]);

  const getZoneLabel = (dayNumber) =>
    getZoneForDay({
      dayZones,
      destinations,
      days: safeDays,
      activities,
      dayNumber,
    });

  const currentDayZone = getZoneLabel(selectedDay);

  const openZoneModal = () => {
    setCustomZoneInput(currentDayZone);
    setZoneModalVisible(true);
  };

  const handleSaveZone = (zoneValue) => {
    onChangeDayZone?.(selectedDay, zoneValue.trim());
    setZoneModalVisible(false);
  };

  const openAddModal = () => {
    setEditingId(null);
    setTimeInput('');
    setPeriod('AM');
    setTitle('');
    setLocation('');
    setLatitude(null);
    setLongitude(null);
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
    setTitle(item.title || '');
    setLocation(item.location || '');
    const itemCoordinates = parseActivityCoordinates(item);
    setLatitude(itemCoordinates.latitude);
    setLongitude(itemCoordinates.longitude);
    setCost(item.cost ? String(item.cost) : '');
    setNotes(item.notes || '');
    setType(item.type || 'visit');
    setError('');
    setModalVisible(true);
  };

  const handleTimeChange = (text) => {
    const digits = text.replace(/\D/g, '').slice(0, 4);

    if (digits.length === 0) {
      setTimeInput('');
      return;
    }

    if (digits.length === 1 && parseInt(digits, 10) >= 2) {
      setTimeInput(`0${digits}:`);
      return;
    }

    if (digits.length >= 2) {
      const h = parseInt(digits.slice(0, 2), 10);
      if (h === 0 || h > 12) return;
    }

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
    if (cleanCost && (Number.isNaN(parsedCost) || parsedCost < 0)) {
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
      latitude: Number.isFinite(latitude) ? latitude : null,
      longitude: Number.isFinite(longitude) ? longitude : null,
      cost: parsedCost && parsedCost > 0 ? parsedCost : null,
      notes: notes.trim(),
      type,
    };

    if (editingId) {
      onUpdateActivity?.(editingId, payload);
    } else {
      onAddActivity?.(payload);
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
          onPress: () => onDeleteActivity?.(id),
        },
      ]
    );
  };

  const handleAddDay = () => {
    const newDay = onAddDay?.();
    if (typeof newDay === 'number') {
      setSelectedDay(newDay);
    } else {
      const nextDay = safeDays.length > 0 ? Math.max(...safeDays) + 1 : 1;
      setSelectedDay(nextDay);
    }
  };

  const handleDeleteDay = (dayToDelete) => {
    if (safeDays.length <= 1) {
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
            const remaining = safeDays.filter((d) => d !== dayToDelete);
            onDeleteDay?.(dayToDelete);
            if (selectedDay === dayToDelete && remaining.length > 0) {
              setSelectedDay(remaining[0]);
            }
          },
        },
      ]
    );
  };

  const dayActivities = useMemo(
    () =>
      (Array.isArray(activities) ? activities : [])
        .filter((item) => item.day === selectedDay)
        .sort((a, b) => parseTimeToMinutes(a.time) - parseTimeToMinutes(b.time)),
    [activities, selectedDay]
  );

  const totalActivitiesCost = useMemo(
    () =>
      (Array.isArray(activities) ? activities : []).reduce(
        (sum, item) => sum + (Number.isFinite(Number(item.cost)) ? Number(item.cost) : 0),
        0
      ),
    [activities]
  );

  const completedCount = dayActivities.filter((a) => a.completed).length;
  const numericBudget = parseFloat(String(budgetLimit || '').replace(',', '.')) || 0;

  const renderActivityCard = (item) => {
    const typeInfo = getActivityTypeInfo(item.type);
    return (
      <View
        key={item.id}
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

            {onToggleCompleted ? (
              <TouchableOpacity onPress={() => onToggleCompleted(item.id)}>
                <Ionicons
                  name={item.completed ? 'checkmark-circle' : 'ellipse-outline'}
                  size={22}
                  color={item.completed ? colors.success : colors.textMuted}
                />
              </TouchableOpacity>
            ) : null}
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
              <Text style={[styles.metaText, { color: colors.textMuted }]} numberOfLines={1}>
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

  const pickerInitialLocation = useMemo(() => {
    if (mapPickerTarget === 'zone') {
      const zoneName = (customZoneInput || currentDayZone || '').trim();
      if (!zoneName) return null;
      const matchedDest = findDestinationForLabel(destinations, zoneName);
      const matchedCoords = matchedDest ? parseActivityCoordinates(matchedDest) : null;
      if (matchedCoords?.latitude !== null && matchedCoords?.longitude !== null) {
        return {
          latitude: matchedCoords.latitude,
          longitude: matchedCoords.longitude,
          place: zoneName,
          city: matchedDest.city || '',
          country: matchedDest.country || '',
          shortLabel: zoneName,
        };
      }
      return { place: zoneName, shortLabel: zoneName };
    }

    const trimmedLocation = (location || '').trim();
    if (latitude !== null && longitude !== null && !(latitude === 0 && longitude === 0)) {
      return {
        latitude,
        longitude,
        place: trimmedLocation || 'Lieu sélectionné',
        shortLabel: trimmedLocation || '',
      };
    }
    if (trimmedLocation) {
      const matchedDest = findDestinationForLabel(destinations, trimmedLocation);
      const matchedCoords = matchedDest ? parseActivityCoordinates(matchedDest) : null;
      if (matchedCoords?.latitude !== null && matchedCoords?.longitude !== null) {
        return {
          latitude: matchedCoords.latitude,
          longitude: matchedCoords.longitude,
          place: trimmedLocation,
          city: matchedDest.city || '',
          country: matchedDest.country || '',
          shortLabel: trimmedLocation,
        };
      }
      return { place: trimmedLocation, shortLabel: trimmedLocation };
    }
    return null;
  }, [mapPickerTarget, customZoneInput, currentDayZone, destinations, location, latitude, longitude]);

  const pickerInitialCenter = useMemo(() => {
    const matchedDest = findDestinationForLabel(destinations, currentDayZone);
    const candidate =
      matchedDest ||
      (Array.isArray(destinations)
        ? destinations.find((d) => {
            const c = parseActivityCoordinates(d);
            return c.latitude !== null && c.longitude !== null;
          })
        : null);
    if (!candidate) return null;
    const coords = parseActivityCoordinates(candidate);
    if (coords.latitude === null || coords.longitude === null) return null;
    return coords;
  }, [destinations, currentDayZone]);

  return (
    <View style={embedded ? styles.embeddedWrap : styles.fullWrap}>
      {/* Sélecteur de jours horizontal avec la zone visible sur chaque jour */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.daysScroll}
        contentContainerStyle={styles.daysRow}
      >
        {safeDays.map((day) => {
          const active = selectedDay === day;
          const count = activities.filter((a) => a.day === day).length;
          const dayDate = getDateForTripDay(startDate, day);
          const dayZone = getZoneLabel(day);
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
              onLongPress={() => (onDeleteDay ? handleDeleteDay(day) : null)}
            >
              <View style={styles.dayChipContent}>
                <View style={styles.dayChipHeaderRow}>
                  <Text style={[styles.dayText, { color: active ? '#FFFFFF' : colors.text }]}>
                    Jour {day}
                  </Text>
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
                </View>

                <Text
                  style={[
                    styles.dayDateText,
                    { color: active ? 'rgba(255,255,255,0.85)' : colors.textMuted },
                  ]}
                >
                  {formatShortDate(dayDate)}
                </Text>

                <View style={styles.dayZoneRow}>
                  <Ionicons
                    name="location-outline"
                    size={11}
                    color={active ? '#FFFFFF' : colors.accent}
                  />
                  <Text
                    style={[
                      styles.dayZoneText,
                      { color: active ? '#FFFFFF' : colors.text },
                    ]}
                    numberOfLines={1}
                  >
                    {dayZone || 'Zone ?'}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        })}

        {onAddDay ? (
          <TouchableOpacity
            style={[styles.addDayChip, { borderColor: colors.accent }]}
            onPress={handleAddDay}
          >
            <Ionicons name="add" size={16} color={colors.accent} />
            <Text style={[styles.addDayText, { color: colors.accent }]}>Jour</Text>
          </TouchableOpacity>
        ) : null}
      </ScrollView>

      {/* Résumé du jour + Zone visible & modifiable + synchronisation budget */}
      <View
        style={[
          styles.summaryBanner,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.summaryTopRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.summaryDateTitle, { color: colors.text }]}>
              {formatFullDate(getDateForTripDay(startDate, selectedDay))}
            </Text>
            <Text style={[styles.summarySub, { color: colors.textMuted }]}>
              {dayActivities.length} activité{dayActivities.length > 1 ? 's' : ''} •{' '}
              {completedCount}/{dayActivities.length} terminée{completedCount > 1 ? 's' : ''}
            </Text>
          </View>
          {showAddButtonInline ? (
            <TouchableOpacity
              style={[styles.inlineAddBtn, { backgroundColor: colors.accent }]}
              onPress={openAddModal}
            >
              <Ionicons name="add" size={18} color="#FFFFFF" />
              <Text style={styles.inlineAddText}>Activité</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Zone visible du jour sélectionné (cliquable pour changer) */}
        <Pressable
          onPress={onChangeDayZone ? openZoneModal : undefined}
          disabled={!onChangeDayZone}
          accessibilityRole="button"
          accessibilityLabel={`Zone du Jour ${selectedDay} : ${currentDayZone || 'non définie'}`}
          style={[
            styles.zoneBannerRow,
            { backgroundColor: colors.accentSoft, borderColor: colors.accentSoft },
          ]}
        >
          <Ionicons name="location" size={15} color={colors.accentSoftText} />
          <Text
            style={[styles.zoneBannerText, { color: colors.accentSoftText }]}
            numberOfLines={1}
          >
            Zone du Jour {selectedDay} :{' '}
            <Text style={styles.zoneBannerValue}>
              {currentDayZone || 'Non définie (appuyez pour choisir)'}
            </Text>
          </Text>
          {onChangeDayZone ? (
            <Ionicons name="create-outline" size={15} color={colors.accentSoftText} />
          ) : null}
        </Pressable>

        {totalActivitiesCost > 0 || numericBudget > 0 ? (
          <View style={[styles.budgetSyncRow, { borderTopColor: colors.border }]}>
            <Ionicons name="wallet-outline" size={14} color={colors.accent} />
            <Text style={[styles.budgetSyncText, { color: colors.textMuted }]}>
              Coût itinéraire :{' '}
              <Text style={{ color: colors.text, fontWeight: '700' }}>
                {totalActivitiesCost.toFixed(0)} DH
              </Text>
              {numericBudget > 0
                ? ` / ${numericBudget.toFixed(0)} DH prévus`
                : ' (synchronisé avec Budget)'}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Liste des activités */}
      {dayActivities.length === 0 ? (
        <View
          style={[
            styles.emptyBox,
            embedded && {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: 14,
              paddingVertical: 24,
              marginTop: 4,
            },
          ]}
        >
          <Ionicons name="calendar-outline" size={38} color={colors.textMuted} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            Rien de prévu pour le Jour {selectedDay}
            {currentDayZone ? ` (${currentDayZone})` : ''}
          </Text>
          <Text style={[styles.emptySub, { color: colors.textMuted }]}>
            Ajoutez une visite, un restaurant, un hôtel ou un transport. Les coûts saisis seront
            synchronisés automatiquement avec le Budget de ce voyage.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>{dayActivities.map(renderActivityCard)}</View>
      )}

      {/* Modal Sélection de zone pour le jour */}
      <Modal
        visible={zoneModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setZoneModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Zone du Jour {selectedDay}
              </Text>
              <TouchableOpacity onPress={() => setZoneModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {destinationLabels.length > 0 ? (
              <>
                <Text style={[styles.label, { color: colors.textMuted }]}>
                  Destinations de ce voyage
                </Text>
                <View style={styles.zoneChipsWrap}>
                  {destinationLabels.map((destName) => {
                    const isSelected = currentDayZone === destName;
                    return (
                      <TouchableOpacity
                        key={destName}
                        style={[
                          styles.zoneOptionChip,
                          {
                            backgroundColor: isSelected ? colors.accent : colors.inputBg,
                            borderColor: isSelected ? colors.accent : colors.border,
                          },
                        ]}
                        onPress={() => handleSaveZone(destName)}
                      >
                        <Ionicons
                          name="location-outline"
                          size={14}
                          color={isSelected ? '#FFFFFF' : colors.accent}
                        />
                        <Text
                          style={[
                            styles.zoneOptionText,
                            { color: isSelected ? '#FFFFFF' : colors.text },
                          ]}
                        >
                          {destName}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            ) : null}

            <Text style={[styles.label, { color: colors.textMuted }]}>
              Ou choisir une zone précise
            </Text>
            <TouchableOpacity
              style={[
                styles.input,
                {
                  backgroundColor: colors.inputBg,
                  borderColor: colors.border,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 10,
                },
              ]}
              onPress={() => {
                setZoneModalVisible(false);
                setMapPickerTarget('zone');
                setTimeout(() => setMapPickerVisible(true), 250);
              }}
            >
              <Text style={{ color: colors.accent, fontSize: 14, fontWeight: '600' }}>
                Choisir sur la carte interactive
              </Text>
              <Ionicons name="map-outline" size={20} color={colors.accent} />
            </TouchableOpacity>

            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.inputBg,
                  color: colors.text,
                  borderColor: colors.border,
                },
              ]}
              placeholder="Ex: Médina de Marrakech, Guéliz, Essaouira..."
              placeholderTextColor={colors.textMuted}
              value={customZoneInput}
              onChangeText={setCustomZoneInput}
            />

            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: colors.accent }]}
              onPress={() => handleSaveZone(customZoneInput)}
            >
              <Text style={styles.saveBtnText}>Enregistrer la zone</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal Ajout / Modification d'activité */}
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
                  : `Jour ${selectedDay}${currentDayZone ? ` • ${currentDayZone}` : ''}`}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {error ? (
              <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
            ) : null}

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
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
                  {
                    backgroundColor: colors.inputBg,
                    color: colors.text,
                    borderColor: colors.border,
                  },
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
                  {
                    backgroundColor: colors.inputBg,
                    color: colors.text,
                    borderColor: colors.border,
                  },
                ]}
                placeholder="Optionnel (ex: 150)"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
                value={cost}
                onChangeText={setCost}
              />

              <Text style={[styles.label, { color: colors.textMuted }]}>
                Lieu (carte interactive)
              </Text>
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
                  setMapPickerTarget('activity');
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
                  {location || 'Choisir sur la carte ou rechercher...'}
                </Text>
                <Ionicons name="map-outline" size={20} color={colors.accent} />
              </TouchableOpacity>

              <Text style={[styles.label, { color: colors.textMuted }]}>Notes</Text>
              <TextInput
                style={[
                  styles.input,
                  styles.textArea,
                  {
                    backgroundColor: colors.inputBg,
                    color: colors.text,
                    borderColor: colors.border,
                  },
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

      {/* Carte interactive (activité ou zone du jour) */}
      <LocationPickerModal
        visible={mapPickerVisible}
        initialLocation={pickerInitialLocation}
        initialCenter={pickerInitialCenter}
        onClose={() => {
          setMapPickerVisible(false);
          if (mapPickerTarget === 'zone') {
            setTimeout(() => setZoneModalVisible(true), 250);
          } else {
            setTimeout(() => setModalVisible(true), 250);
          }
        }}
        onSelectLocation={(picked) => {
          setMapPickerVisible(false);
          if (mapPickerTarget === 'zone') {
            const pickedZone =
              picked.city || picked.place || picked.shortLabel || picked.displayName || '';
            if (pickedZone) {
              onChangeDayZone?.(selectedDay, pickedZone);
              setCustomZoneInput(pickedZone);
            }
            return;
          }
          setLocation(picked.shortLabel || picked.displayName || picked.place || '');
          setLatitude(parseCoordinate(picked.latitude));
          setLongitude(parseCoordinate(picked.longitude));
          setTimeout(() => setModalVisible(true), 250);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  embeddedWrap: {
    width: '100%',
  },
  fullWrap: {
    flex: 1,
  },
  daysScroll: { flexGrow: 0, marginBottom: 12 },
  daysRow: { gap: 8, paddingVertical: 2 },
  dayChip: {
    minWidth: 112,
    maxWidth: 150,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  dayChipContent: {
    gap: 2,
  },
  dayChipHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dayText: { fontSize: 13, fontWeight: '700' },
  dayDateText: { fontSize: 11 },
  dayZoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 3,
  },
  dayZoneText: {
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 1,
  },
  dayCountBadge: { paddingHorizontal: 7, paddingVertical: 1, borderRadius: 10 },
  dayCountText: { fontSize: 11, fontWeight: '700' },
  addDayChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    gap: 4,
  },
  addDayText: { fontSize: 13, fontWeight: '700' },
  summaryBanner: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginBottom: 12,
    gap: 10,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  summaryDateTitle: {
    fontSize: 14,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  summarySub: { fontSize: 12, marginTop: 2 },
  inlineAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  inlineAddText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  zoneBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  zoneBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  zoneBannerValue: {
    fontWeight: '700',
  },
  zoneChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  zoneOptionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  zoneOptionText: {
    fontSize: 13,
    fontWeight: '600',
  },
  budgetSyncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  budgetSyncText: {
    fontSize: 12,
    flexShrink: 1,
  },
  list: {
    gap: 10,
  },
  card: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  timeCol: {
    width: 68,
    alignItems: 'center',
    marginRight: 10,
  },
  timeText: { fontSize: 12, fontWeight: '700', marginBottom: 6, textAlign: 'center' },
  timelineDot: { width: 10, height: 10, borderRadius: 5 },
  timelineLine: { width: 2, flex: 1, marginTop: 4 },
  cardBody: { flex: 1 },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  badgesRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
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
  cardTitle: { fontSize: 15, fontWeight: '700', marginBottom: 4 },
  completedText: { textDecorationLine: 'line-through' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 },
  metaText: { fontSize: 12, flex: 1 },
  notesText: { fontSize: 12, lineHeight: 17, marginBottom: 6 },
  cardActions: { flexDirection: 'row', gap: 16, marginTop: 4 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actionText: { fontSize: 12, fontWeight: '600' },
  emptyBox: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  emptyTitle: { fontSize: 15, fontWeight: '700', marginTop: 10, textAlign: 'center' },
  emptySub: { fontSize: 13, textAlign: 'center', marginTop: 4, lineHeight: 18 },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '88%',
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
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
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
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  textArea: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  saveBtn: {
    marginTop: 18,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
