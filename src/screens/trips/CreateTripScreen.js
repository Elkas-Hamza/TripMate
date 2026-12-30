import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '../../components/ui/Button';
import IconButton from '../../components/IconButton';
import InputField from '../../components/ui/InputField';
import DestinationList from '../../components/trips/DestinationList';
import TripDatePicker from '../../components/trips/TripDatePicker';
import TripProgress from '../../components/trips/TripProgress';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import { createTrip, updateTrip } from '../../services/firestore/trips';

function durationInDays(startDate, endDate) {
  if (!startDate || !endDate) return 0;
  const startUtc = Date.UTC(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  const endUtc = Date.UTC(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  return Math.floor((endUtc - startUtc) / 86400000) + 1;
}

function toDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDate(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return new Date(value);
  if (typeof value !== 'string') return null;

  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (
    date.getFullYear() !== Number(match[1]) ||
    date.getMonth() !== Number(match[2]) - 1 ||
    date.getDate() !== Number(match[3])
  ) {
    return null;
  }
  return date;
}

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
  const editing = Boolean(initialTrip?.id);
  const [step, setStep] = useState(1);
  const [title, setTitle] = useState(() => initialTrip?.title || '');
  const [startDate, setStartDate] = useState(() => parseDate(initialTrip?.startDate));
  const [endDate, setEndDate] = useState(() => parseDate(initialTrip?.endDate));
  const [selectedDestinations, setSelectedDestinations] = useState(() =>
    Array.isArray(initialTrip?.destinations) ? [...initialTrip.destinations] : []
  );
  const [isPublic, setIsPublic] = useState(() => initialTrip?.isPublic === true);
  const [titleError, setTitleError] = useState('');
  const [dateError, setDateError] = useState('');
  const [destinationError, setDestinationError] = useState('');
  const [creationError, setCreationError] = useState('');
  const [creating, setCreating] = useState(false);
  const creatingRef = useRef(false);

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
      setTitleError('');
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
    }
    setStep((current) => Math.min(3, current + 1));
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
      const tripData = {
        title: title.trim(),
        startDate: toDateString(startDate),
        endDate: toDateString(endDate),
        duration: durationInDays(startDate, endDate),
        destinations: selectedDestinations,
        isPublic,
      };

      if (editing) {
        const updatedTrip = await updateTrip(user.id, initialTrip.id, tripData);
        if (onUpdated) {
          onUpdated({ ...initialTrip, ...updatedTrip });
        } else if (navigation?.canGoBack()) {
          navigation.goBack();
        }
      } else {
        const trip = await createTrip(user.id, tripData);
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

  const duration = durationInDays(startDate, endDate);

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
          { paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <TripProgress step={step} />

        {step === 1 ? (
          <View style={styles.stepContent}>
            <Text style={[styles.heading, { color: theme.text }]}>Nommez votre voyage</Text>
            <Text style={[styles.description, { color: theme.textSecondary }]}>
              Choisissez un titre court pour retrouver facilement votre itinéraire.
            </Text>
            <InputField
              label="Titre du voyage"
              value={title}
              onChangeText={(value) => {
                setTitle(value);
                if (value.trim()) setTitleError('');
              }}
              placeholder="Ex. Escapade à Lisbonne"
              error={titleError}
              autoCapitalize="sentences"
              maxLength={60}
              returnKeyType="done"
              style={styles.field}
            />
          </View>
        ) : null}

        {step === 2 ? (
          <View style={styles.stepContent}>
            <Text style={[styles.heading, { color: theme.text }]}>Dates du séjour</Text>
            <Text style={[styles.description, { color: theme.textSecondary }]}>
              Choisissez votre date de départ et votre date de retour.
            </Text>
            <TripDatePicker
              startDate={startDate}
              endDate={endDate}
              onStartDateChange={(date) => {
                setStartDate(date);
                setDateError('');
              }}
              onEndDateChange={(date) => {
                setEndDate(date);
                setDateError('');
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
            <Text style={[styles.heading, { color: theme.text }]}>Étapes du voyage</Text>
            <Text style={[styles.description, { color: theme.textSecondary }]}>
              Ajoutez vos destinations et ajustez leur ordre.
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
                setSelectedDestinations((current) => moveDestination(current, id, targetIndex));
              }}
            />
            <View
              style={[
                styles.publishCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <View style={styles.publishText}>
                <Text style={[styles.publishTitle, { color: theme.text }]}>Publier dans Explorer</Text>
                <Text style={[styles.publishHint, { color: theme.textSecondary }]}>
                  Les utilisateurs connectés pourront voir ce voyage et le rejoindre immédiatement.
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
            {destinationError ? (
              <Text style={[styles.validationError, { color: theme.danger }]}>
                {destinationError}
              </Text>
            ) : null}
            {creationError ? (
              <Text style={[styles.validationError, { color: theme.danger }]}>
                {creationError}
              </Text>
            ) : null}
          </View>
        ) : null}

        <View style={styles.actions}>
          {step < 3 ? (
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
          {creationError && step < 3 ? (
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
    marginBottom: 24,
  },
  field: {
    marginTop: 8,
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
    marginTop: 32,
  },
});
