import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/ThemeContext';
import {
  addDestinationToTrip,
  hasDestination,
  removeDestinationFromTrip,
} from '../../services/firestore/tripDestinations';
import { formatTripRange } from '../../utils/date';
import { parseTripDate } from '../../utils/trips';

export default function AddToTripSheet({
  visible,
  destination,
  trips,
  userId,
  onClose,
  onCreateTrip,
  onResult,
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [adding, setAdding] = useState(false);

  const ownTrips = visible && destination ? trips.filter((trip) => trip.ownerId === userId) : [];

  const changeTrip = async (trip, action) => {
    if (adding || !destination || !userId) return;
    setAdding(true);
    const name = destination.name;
    const title = trip.title || 'Voyage sans titre';
    try {
      const result =
        action === 'remove'
          ? await removeDestinationFromTrip(userId, trip, destination)
          : await addDestinationToTrip(userId, trip, destination);
      onClose();
      const messages = {
        added: { type: 'success', text: `${name} ajoutée à « ${title} ».` },
        removed: { type: 'info', text: `${name} retirée de « ${title} ».` },
        last: { type: 'error', text: `« ${title} » doit garder au moins une destination.` },
        absent: { type: 'info', text: `${name} n’est pas dans « ${title} ».` },
        duplicate: { type: 'info', text: `${name} est déjà dans « ${title} ».` },
      };
      onResult(messages[result]);
    } catch (error) {
      console.warn('Modification du voyage impossible', error);
      onClose();
      onResult({ type: 'error', text: 'Modification impossible. Vérifiez votre connexion.' });
    } finally {
      setAdding(false);
    }
  };

  return (
    <Modal transparent animationType="slide" visible={visible} onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: theme.surface, paddingBottom: insets.bottom + 16 }]}>
        <View style={[styles.grab, { backgroundColor: theme.border }]} />
        <Text style={[styles.title, { color: theme.text }]}>Ajouter à un voyage</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          Ajoutez {destination?.name} à un voyage, ou retirez-la d’un voyage qui la contient.
        </Text>

        {ownTrips.length === 0 ? (
          <View style={styles.empty}>
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              Vous n’avez pas encore de voyage créé.
            </Text>
            <Pressable
              onPress={() => {
                onClose();
                onCreateTrip();
              }}
              style={[styles.primary, { backgroundColor: theme.accent }]}
            >
              <Text style={[styles.primaryText, { color: theme.accentText }]}>Créer un voyage</Text>
            </Pressable>
          </View>
        ) : (
          ownTrips.map((trip) => {
            const start = parseTripDate(trip.startDate);
            const end = parseTripDate(trip.endDate);
            const included = hasDestination(trip, destination);
            return (
              <View key={trip.id} style={[styles.row, { borderColor: theme.border }]}>
                <View style={styles.rowText}>
                  <Text style={[styles.rowTitle, { color: theme.text }]} numberOfLines={1}>
                    {trip.title || 'Voyage sans titre'}
                  </Text>
                  <Text style={[styles.rowSub, { color: theme.textSecondary }]}>
                    {start && end ? formatTripRange(start, end) : 'Dates non renseignées'}
                  </Text>
                </View>
                {included ? (
                  <Pressable
                    onPress={() => changeTrip(trip, 'remove')}
                    disabled={adding}
                    accessibilityRole="button"
                    style={[styles.action, { borderColor: theme.danger }]}
                  >
                    <Text style={[styles.actionText, { color: theme.danger }]}>Retirer</Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={() => changeTrip(trip, 'add')}
                    disabled={adding}
                    accessibilityRole="button"
                    style={[styles.action, styles.actionPrimary, { backgroundColor: theme.accent }]}
                  >
                    <Text style={[styles.actionText, { color: theme.accentText }]}>Ajouter</Text>
                  </Pressable>
                )}
              </View>
            );
          })
        )}

        <Pressable onPress={onClose} style={styles.cancel}>
          <Text style={[styles.cancelText, { color: theme.textSecondary }]}>Annuler</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  grab: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
    marginTop: 4,
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginTop: 10,
  },
  rowText: {
    flex: 1,
    marginRight: 8,
  },
  action: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPrimary: {
    borderWidth: 0,
  },
  actionText: {
    fontSize: 14,
    fontWeight: '600',
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 2,
  },
  empty: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 16,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
  },
  primary: {
    height: 46,
    alignSelf: 'stretch',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: {
    fontSize: 15,
    fontWeight: '600',
  },
  cancel: {
    alignItems: 'center',
    paddingVertical: 14,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
