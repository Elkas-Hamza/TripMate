import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Card from '../ui/Card';
import DestinationImage from '../DestinationImage';
import { useTheme } from '../../theme/ThemeContext';

function parseTripDate(value) {
  if (typeof value !== 'string') return null;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDateRange(startDate, endDate) {
  const start = parseTripDate(startDate);
  const end = parseTripDate(endDate);
  if (!start || !end) return 'Dates non renseignées';
  const options = { day: 'numeric', month: 'short', year: 'numeric' };
  return `${start.toLocaleDateString('fr-FR', options)} – ${end.toLocaleDateString('fr-FR', options)}`;
}

export default function TripCard({ trip, onEdit, onDelete, deleting = false }) {
  const { theme } = useTheme();
  const destinations = Array.isArray(trip.destinations) ? trip.destinations : [];
  const firstDestination = destinations[0];
  const budget = trip.budget ?? trip.budgetLimit;
  const destinationNames = destinations
    .map((destination) => destination.name)
    .filter(Boolean)
    .join(' · ');

  return (
    <Card style={styles.card} contentStyle={styles.cardContent}>
      <View style={[styles.imageWrap, { backgroundColor: theme.placeholder }]}>
        <DestinationImage source={firstDestination?.image} />
        <View style={[styles.destinationCount, { backgroundColor: theme.overlay }]}>
          <Ionicons name="location-outline" size={14} color={theme.accent} />
          <Text style={[styles.countText, { color: theme.text }]}>
            {destinations.length} destination{destinations.length > 1 ? 's' : ''}
          </Text>
        </View>
      </View>
      <View style={styles.content}>
        <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
          {trip.title || 'Voyage sans titre'}
        </Text>
        <Text style={[styles.destinations, { color: theme.textSecondary }]} numberOfLines={2}>
          {destinationNames || 'Aucune destination'}
        </Text>
        <View style={styles.metaRow}>
          <Ionicons name="calendar-outline" size={16} color={theme.accent} />
          <Text style={[styles.metaText, { color: theme.textSecondary }]}>
            {formatDateRange(trip.startDate, trip.endDate)}
          </Text>
        </View>
        {Number.isFinite(Number(budget)) && budget !== null && budget !== undefined ? (
          <View style={styles.metaRow}>
            <Ionicons name="wallet-outline" size={16} color={theme.accent} />
            <Text style={[styles.metaText, { color: theme.textSecondary }]}>
              Budget : {Number(budget).toLocaleString('fr-FR')}
            </Text>
          </View>
        ) : null}
        <View style={styles.actions}>
          <Pressable
            onPress={onEdit}
            accessibilityRole="button"
            accessibilityLabel={`Modifier ${trip.title || 'ce voyage'}`}
            style={[styles.action, { borderColor: theme.border }]}
          >
            <Ionicons name="create-outline" size={17} color={theme.accent} />
            <Text style={[styles.actionText, { color: theme.text }]}>Modifier</Text>
          </Pressable>
          <Pressable
            onPress={onDelete}
            disabled={deleting}
            accessibilityRole="button"
            accessibilityLabel={`Supprimer ${trip.title || 'ce voyage'}`}
            accessibilityState={{ disabled: deleting, busy: deleting }}
            style={[
              styles.action,
              { borderColor: theme.border },
              deleting && styles.disabledAction,
            ]}
          >
            {deleting ? (
              <ActivityIndicator size="small" color={theme.danger} />
            ) : (
              <Ionicons name="trash-outline" size={17} color={theme.danger} />
            )}
            <Text style={[styles.actionText, { color: theme.danger }]}>Supprimer</Text>
          </Pressable>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 0,
    overflow: 'hidden',
  },
  cardContent: {
    flex: 1,
  },
  imageWrap: {
    height: 150,
    position: 'relative',
  },
  destinationCount: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
  },
  countText: {
    fontSize: 12,
    fontWeight: '600',
  },
  content: {
    padding: 16,
    gap: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  destinations: {
    fontSize: 14,
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metaText: {
    fontSize: 13,
    flexShrink: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  action: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 10,
  },
  actionText: {
    fontSize: 13,
    fontWeight: '600',
  },
  disabledAction: {
    opacity: 0.6,
  },
});
