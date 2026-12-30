import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '../../components/ui/Button';
import IconButton from '../../components/IconButton';
import InputField from '../../components/ui/InputField';
import DestinationList from '../../components/trips/DestinationList';
import ItineraryPlanner from '../../components/trips/ItineraryPlanner';
import TripDatePicker from '../../components/trips/TripDatePicker';
import TripProgress from '../../components/trips/TripProgress';
import { useAuth } from '../../context/AuthContext';
import { useTripPlanning } from '../../context/TripPlanningContext';
import { useTheme } from '../../theme/ThemeContext';
import {
  buildDaysFromDuration,
  computeEndDateFromDays,
  DEFAULT_BUDGET_LIMIT,
  durationInDays,
  getTripBudgetLimitString,
  getTripDays,
  parseTripDate,
  toDateString,
} from '../../utils/tripPlanning';

const TOTAL_STEPS = 4;

function moveDestination(items, id, targetIndex) {
  const currentIndex = items.findIndex((item) => item.id === id);
  if (currentIndex < 0 || currentIndex === targetIndex) return items;
  const next = [...items];
  const [destination] = next.splice(currentIndex, 1);
  next.splice(targetIndex, 0, destination);
  return next;
}

function normalizeDestinationValue(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('fr');
}

function isSameDestination(first, second) {
  const firstName = normalizeDestinationValue(first.city || first.name || first.place);
  const secondName = normalizeDestinationValue(second.city || second.name || second.place);
  if (!firstName || firstName !== secondName) return false;

  const firstCountry = normalizeDestinationValue(first.country);
  const secondCountry = normalizeDestinationValue(second.country);
  return !firstCountry || !secondCountry || firstCountry === secondCountry;
}

export default function CreateTripScreen({
  navigation,
  onBack,
  onCreated,
  onUpdated,
  initialTrip,
}) {
  const { user } = useAuth();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { createTripWithPlanning, updateTripWithPlanning } = useTripPlanning();
  const editing = Boolean(initialTrip?.id);

  const [step, setStep] = useState(1);
  const [title, setTitle] = useState(() => initialTrip?.title || '');
  const [budgetLimit, setBudgetLimit] = useState(() =>
    initialTrip ? getTripBudgetLimitString(initialTrip) : DEFAULT_BUDGET_LIMIT
  );
  const [startDate, setStartDate] = useState(() => parseTripDate(initialTrip?.startDate));
  const [endDate, setEndDate] = useState(() => parseTripDate(initialTrip?.endDate));
  const [selectedDestinations, setSelectedDestinations] = useState(() =>
    Array.isArray(initialTrip?.destinations) ? [...initialTrip.destinations] : []
  );
  const [days, setDays] = useState(() =>
    initialTrip ? getTripDays(initialTrip) : [1, 2, 3]
  );
  const [selectedDay, setSelectedDay] = useState(() =>
    initialTrip ? getTripDays(initialTrip)[0] : 1
  );
  const [dayZones, setDayZones] = useState(() =>
    initialTrip?.dayZones && typeof initialTrip.dayZones === 'object'
      ? { ...initialTrip.dayZones }
      : {}
  );
  const [activities, setActivities] = useState(() =>
    Array.isArray(initialTrip?.activities) ? [...initialTrip.activities] : []
  );
  const [isPublic, setIsPublic] = useState(() => initialTrip?.isPublic === true);

  const [titleError, setTitleError] = useState('');
  const [budgetError, setBudgetError] = useState('');
  const [dateError, setDateError] = useState('');
  const [destinationError, setDestinationError] = useState('');
  const [creationError, setCreationError] = useState('');
  const [creating, setCreating] = useState(false);
  const creatingRef = useRef(false);

  const duration = useMemo(
    () => durationInDays(startDate, endDate),
    [startDate, endDate]
  );

  const syncDaysWithDates = (nextStart, nextEnd) => {
    const nextDuration = durationInDays(nextStart, nextEnd);
    if (nextDuration > 0) {
      const nextDays = buildDaysFromDuration(nextDuration, [], activities);
      setDays(nextDays);
      setSelectedDay((current) => (nextDays.includes(current) ? current : nextDays[0]));
    }
  };

  const goBack = () => {
    if (creating) return;
    if (step > 1) {
      setStep((current) => current - 1);
    } else if (onBack) {
      onBack();
    } else if (navigation?.canGoBack()) {
      navigation.goBack();
    }
  };

  const continueToNextStep = () => {
    if (step === 1) {
      if (!title.trim()) {
        setTitleError('Saisissez un titre pour votre voyage.');
        return;
      }
      const cleanBudget = budgetLimit.trim().replace(',', '.');
      if (cleanBudget) {
        const parsed = parseFloat(cleanBudget);
        if (Number.isNaN(parsed) || parsed < 0) {
          setBudgetError('Le budget doit être un montant positif.');
          return;
        }
      }
      setTitleError('');
      setBudgetError('');
    } else if (step === 2) {
      if (!startDate || !endDate) {
        setDateError('Sélectionnez une date de départ et une date de retour.');
        return;
      }
      if (endDate < startDate) {
        setDateError('La date de retour doit être après la date de départ.');
        return;
      }
      setDateError('');
      syncDaysWithDates(startDate, endDate);
    } else if (step === 3) {
      if (selectedDestinations.length === 0) {
        setDestinationError('Ajoutez au moins une destination.');
        return;
      }
      setDestinationError('');
    }

    setStep((current) => Math.min(TOTAL_STEPS, current + 1));
  };

  // Actions locales sur l'itinéraire pendant la création/modification
  const handleAddActivity = (payload) => {
    const newActivity = {
      ...payload,
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      completed: false,
    };
    setActivities((prev) => [...prev, newActivity]);
  };

  const handleUpdateActivity = (id, payload) => {
    setActivities((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...payload } : item))
    );
  };

  const handleDeleteActivity = (id) => {
    setActivities((prev) => prev.filter((item) => item.id !== id));
  };

  const handleToggleActivityCompleted = (id) => {
    setActivities((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      )
    );
  };

  const handleAddDay = () => {
    const nextDay = days.length > 0 ? Math.max(...days) + 1 : 1;
    const nextDays = [...days, nextDay];
    setDays(nextDays);
    if (startDate) {
      const updatedEnd = computeEndDateFromDays(startDate, nextDays.length);
      if (updatedEnd) setEndDate(updatedEnd);
    }
    return nextDay;
  };

  const handleDeleteDay = (dayToDelete) => {
    if (days.length <= 1) return;
    const nextDays = days.filter((d) => d !== dayToDelete);
    setDays(nextDays);
    setDayZones((prev) => {
      const next = { ...prev };
      delete next[String(dayToDelete)];
      return next;
    });
    setActivities((prev) => prev.filter((a) => a.day !== dayToDelete));
    if (startDate) {
      const updatedEnd = computeEndDateFromDays(startDate, nextDays.length);
      if (updatedEnd) setEndDate(updatedEnd);
    }
  };

  const handleChangeDayZone = (dayNumber, zoneName) => {
    setDayZones((prev) => {
      const next = { ...prev };
      const clean = String(zoneName || '').trim();
      if (clean) {
        next[String(dayNumber)] = clean;
      } else {
        delete next[String(dayNumber)];
      }
      return next;
    });
  };

  const submitTrip = async () => {
    if (creatingRef.current) return;
    if (!title.trim()) {
      setStep(1);
      setTitleError('Saisissez un titre pour votre voyage.');
      return;
    }
    if (!startDate || !endDate || endDate < startDate) {
      setStep(2);
      setDateError('Sélectionnez des dates de séjour valides.');
      return;
    }
    if (selectedDestinations.length === 0) {
      setStep(3);
      setDestinationError('Ajoutez au moins une destination.');
      return;
    }
    if (!user?.id) {
      setCreationError('Vous devez être connecté pour créer un voyage.');
      return;
    }

    creatingRef.current = true;
    setCreating(true);
    setCreationError('');

    try {
      const normalizedBudget = budgetLimit.trim().replace(',', '.');
      const finalDays =
        days.length > 0 ? days : buildDaysFromDuration(duration || 1, [], activities);
      const computedEnd =
        computeEndDateFromDays(startDate, finalDays.length) || endDate;

      const tripData = {
        title: title.trim(),
        budgetLimit: normalizedBudget,
        startDate: toDateString(startDate),
        endDate: toDateString(computedEnd),
        duration: finalDays.length,
        destinations: selectedDestinations,
        days: finalDays,
        dayZones,
        activities,
        isPublic,
      };

      if (editing) {
        const updatedTrip = await updateTripWithPlanning(initialTrip.id, tripData);
        if (onUpdated) {
          onUpdated({ ...initialTrip, ...updatedTrip });
        } else if (navigation?.canGoBack()) {
          navigation.goBack();
        }
      } else {
        const trip = await createTripWithPlanning(tripData);
        if (onCreated) {
          onCreated(trip);
        } else if (navigation?.canGoBack()) {
          navigation.goBack();
        }
      }
    } catch (error) {
      console.warn('Enregistrement du voyage Firestore impossible', error);
      setCreationError(
        error?.message ||
          `Impossible de ${editing ? 'modifier' : 'créer'} le voyage. Vérifiez votre connexion puis réessayez.`
      );
    } finally {
      creatingRef.current = false;
      setCreating(false);
    }
  };

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: theme.background, paddingTop: insets.top + 8 },
      ]}
    >
      <View style={styles.header}>
        <IconButton name="arrow-back" onPress={goBack} />
        <Text style={[styles.headerTitle, { color: theme.text }]}>
          {editing ? 'Modifier le voyage' : 'Nouveau voyage'}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 28 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <TripProgress step={step} totalSteps={TOTAL_STEPS} />

        {step === 1 ? (
          <View style={styles.stepContent}>
            <Text style={[styles.heading, { color: theme.text }]}>
              Nom et budget du voyage
            </Text>
            <Text style={[styles.description, { color: theme.textSecondary }]}>
              Choisissez un titre et définissez le budget prévu. Il sera synchronisé avec
              votre itinéraire et le suivi du budget.
            </Text>
            <InputField
              label="Titre du voyage"
              value={title}
              onChangeText={(value) => {
                setTitle(value);
                if (value.trim()) setTitleError('');
              }}
              placeholder="Ex. Escapade à Marrakech"
              error={titleError}
              autoCapitalize="sentences"
              maxLength={60}
              returnKeyType="next"
              style={styles.field}
            />
            <InputField
              label="Budget prévu (DH)"
              value={budgetLimit}
              onChangeText={(value) => {
                setBudgetLimit(value);
                setBudgetError('');
              }}
              placeholder="Ex. 5000"
              keyboardType="numeric"
              icon="wallet-outline"
              hint="Modifiable à tout moment depuis le budget du voyage."
              error={budgetError}
              style={styles.fieldSpacing}
            />
          </View>
        ) : null}

        {step === 2 ? (
          <View style={styles.stepContent}>
            <Text style={[styles.heading, { color: theme.text }]}>Dates du séjour</Text>
            <Text style={[styles.description, { color: theme.textSecondary }]}>
              Les jours de votre itinéraire seront générés automatiquement selon ces dates.
            </Text>
            <TripDatePicker
              startDate={startDate}
              endDate={endDate}
              onStartDateChange={(date) => {
                setStartDate(date);
                setDateError('');
                if (endDate && date <= endDate) {
                  syncDaysWithDates(date, endDate);
                }
              }}
              onEndDateChange={(date) => {
                setEndDate(date);
                setDateError('');
                if (startDate && date && startDate <= date) {
                  syncDaysWithDates(startDate, date);
                }
              }}
              error={dateError}
            />
            {duration > 0 ? (
              <View style={[styles.durationCard, { backgroundColor: theme.accentSoft }]}>
                <Text style={[styles.durationText, { color: theme.accentSoftText }]}>
                  Durée du voyage : {duration} jour{duration > 1 ? 's' : ''}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {step === 3 ? (
          <View style={styles.stepContent}>
            <Text style={[styles.heading, { color: theme.text }]}>
              Destinations du voyage
            </Text>
            <Text style={[styles.description, { color: theme.textSecondary }]}>
              Recherchez vos destinations ou choisissez-les sur la carte interactive, puis
              ajustez leur ordre.
            </Text>
            <DestinationList
              selectedDestinations={selectedDestinations}
              onAdd={(destination) => {
                setSelectedDestinations((current) =>
                  current.some(
                    (item) =>
                      item.id === destination.id || isSameDestination(item, destination)
                  )
                    ? current
                    : [...current, destination]
                );
                setDestinationError('');
              }}
              onRemove={(id) => {
                setSelectedDestinations((current) =>
                  current.filter((destination) => destination.id !== id)
                );
              }}
              onMove={(id, targetIndex) => {
                setSelectedDestinations((current) =>
                  moveDestination(current, id, targetIndex)
                );
              }}
            />
            {destinationError ? (
              <Text style={[styles.validationError, { color: theme.danger }]}>
                {destinationError}
              </Text>
            ) : null}
          </View>
        ) : null}

        {step === 4 ? (
          <View style={styles.stepContent}>
            <Text style={[styles.heading, { color: theme.text }]}>
              Itinéraire : {title.trim() || 'Votre voyage'}
            </Text>
            <Text style={[styles.description, { color: theme.textSecondary }]}>
              Chaque jour affiche sa zone. Planifiez vos activités jour par jour : les coûts
              sont synchronisés avec le budget de ce voyage.
            </Text>

            <ItineraryPlanner
              days={days}
              startDate={startDate || new Date()}
              destinations={selectedDestinations}
              dayZones={dayZones}
              activities={activities}
              budgetLimit={budgetLimit}
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
              onChangeDayZone={handleChangeDayZone}
              onAddActivity={handleAddActivity}
              onUpdateActivity={handleUpdateActivity}
              onDeleteActivity={handleDeleteActivity}
              onToggleCompleted={handleToggleActivityCompleted}
              onAddDay={handleAddDay}
              onDeleteDay={handleDeleteDay}
              embedded
            />

            <View
              style={[
                styles.publishCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <View style={styles.publishText}>
                <Text style={[styles.publishTitle, { color: theme.text }]}>
                  Publier dans Explorer
                </Text>
                <Text style={[styles.publishHint, { color: theme.textSecondary }]}>
                  Les utilisateurs connectés pourront voir ce voyage et le rejoindre
                  immédiatement.
                </Text>
              </View>
              <Switch
                value={isPublic}
                onValueChange={setIsPublic}
                trackColor={{ false: theme.chipBorder, true: theme.accent }}
                thumbColor="#FFFFFF"
                accessibilityLabel="Publier le voyage dans Explorer"
              />
            </View>

            {creationError ? (
              <Text style={[styles.validationError, { color: theme.danger }]}>
                {creationError}
              </Text>
            ) : null}
          </View>
        ) : null}

        <View style={styles.actions}>
          {step < TOTAL_STEPS ? (
            <Button
              title="Continuer"
              icon="arrow-forward"
              iconPosition="right"
              onPress={continueToNextStep}
            />
          ) : (
            <Button
              title={editing ? 'Enregistrer les modifications' : 'Créer le voyage'}
              icon={editing ? 'save-outline' : 'checkmark'}
              onPress={submitTrip}
              loading={creating}
              loadingTitle={editing ? 'Enregistrement...' : 'Création en cours...'}
              disabled={creating}
            />
          )}
          {creationError && step < TOTAL_STEPS ? (
            <Text style={[styles.validationError, { color: theme.danger }]}>
              {creationError}
            </Text>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 14,
  },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
  },
  headerSpacer: {
    width: 44,
    height: 44,
  },
  content: {
    paddingHorizontal: 20,
  },
  stepContent: {
    flex: 1,
  },
  heading: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    marginTop: 8,
    marginBottom: 20,
  },
  field: {
    marginTop: 4,
  },
  fieldSpacing: {
    marginTop: 16,
  },
  durationCard: {
    alignSelf: 'flex-start',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginTop: 16,
  },
  durationText: {
    fontSize: 13,
    fontWeight: '700',
  },
  publishCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 12,
    marginTop: 20,
  },
  publishText: {
    flex: 1,
    gap: 4,
  },
  publishTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  publishHint: {
    fontSize: 12,
    lineHeight: 17,
  },
  validationError: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
  },
  actions: {
    marginTop: 28,
  },
});
