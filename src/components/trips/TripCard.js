import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Card from '../ui/Card';
import DestinationImage from '../DestinationImage';
import { useTheme } from '../../theme/ThemeContext';
import {
  formatTripDateRange,
  getTripBudgetNumber,
  getTripTotalSpent,
} from '../../utils/tripPlanning';

export default function TripCard({
  trip,
  onPress,
  onOpenItinerary,
  onOpenBudget,
  onEdit,
  onDelete,
  deleting = false,
}) {
  const { theme } = useTheme();
  const handleOpenDetail = onPress || onOpenItinerary;
  const destinations = Array.isArray(trip.destinations) ? trip.destinations : [];
  const activities = Array.isArray(trip.activities) ? trip.activities : [];
  const firstDestination = destinations[0];
  const budgetTotal = getTripBudgetNumber(trip);
  const totalSpent = getTripTotalSpent(trip);
  const budgetProgress = budgetTotal > 0 ? Math.min(totalSpent / budgetTotal, 1) : 0;
  const isOverBudget = budgetTotal > 0 && totalSpent > budgetTotal;

  const destinationNames = destinations
    .map((destination) => destination.name || destination.city || destination.place)
    .filter(Boolean)
    .join(' · ');

  return (
    <Card style={styles.card} contentStyle={styles.cardContent}>
      <Pressable
        onPress={handleOpenDetail}
        accessibilityRole="button"
        accessibilityLabel={`Voir les détails de ${trip.title || 'ce voyage'}`}
      >
        <View style={[styles.imageWrap, { backgroundColor: theme.placeholder }]}>
          <DestinationImage source={firstDestination?.image} />
          <View style={[styles.destinationCount, { backgroundColor: theme.overlay }]}>
            <Ionicons name="location-outline" size={14} color={theme.accent} />
            <Text style={[styles.countText, { color: theme.text }]}>
              {destinations.length} destination{destinations.length > 1 ? 's' : ''}
            </Text>
          </View>
        </View>
      </Pressable>

      <View style={styles.content}>
        <Pressable
          onPress={handleOpenDetail}
          accessibilityRole="button"
          accessibilityLabel={`Voir les détails de ${trip.title || 'ce voyage'}`}
          style={styles.detailsPressable}
        >
          <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
            {trip.title || 'Voyage sans titre'}
          </Text>
          <Text style={[styles.destinations, { color: theme.textSecondary }]} numberOfLines={2}>
            {destinationNames || 'Aucune destination'}
          </Text>

          <View style={styles.metaRow}>
            <Ionicons name="calendar-outline" size={16} color={theme.accent} />
            <Text style={[styles.metaText, { color: theme.textSecondary }]}>
              {formatTripDateRange(trip.startDate, trip.endDate)}
            </Text>
          </View>

          <View style={styles.metaRow}>
            <Ionicons name="map-outline" size={16} color={theme.accent} />
            <Text style={[styles.metaText, { color: theme.textSecondary }]}>
              Itinéraire : {activities.length} activité{activities.length > 1 ? 's' : ''}
            </Text>
          </View>

          <View style={styles.budgetSection}>
            <View style={styles.metaRow}>
              <Ionicons
                name="wallet-outline"
                size={16}
                color={isOverBudget ? theme.danger : theme.accent}
              />
              <Text style={[styles.metaText, { color: theme.textSecondary }]}>
                {budgetTotal > 0
                  ? `Budget : ${totalSpent.toFixed(0)} / ${budgetTotal.toFixed(0)} DH`
                  : totalSpent > 0
                    ? `Dépensé : ${totalSpent.toFixed(0)} DH`
                    : 'Budget non défini'}
              </Text>
            </View>
            {budgetTotal > 0 ? (
              <View style={[styles.progressTrack, { backgroundColor: theme.surfaceAlt }]}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${budgetProgress * 100}%`,
                      backgroundColor: isOverBudget ? theme.danger : theme.accent,
                    },
                  ]}
                />
              </View>
            ) : null}
          </View>
        </Pressable>

        {/* Actions principales : Itinéraire & Carte + Budget */}
        <View style={styles.primaryActions}>
          <Pressable
            onPress={onOpenItinerary}
            accessibilityRole="button"
            accessibilityLabel={`Ouvrir l’itinéraire et la carte de ${trip.title || 'ce voyage'}`}
            style={[styles.primaryAction, { backgroundColor: theme.accent }]}
          >
            <Ionicons name="map-outline" size={16} color={theme.accentText} />
            <Text style={[styles.primaryActionText, { color: theme.accentText }]}>
              Itinéraire & Carte
            </Text>
          </Pressable>

          <Pressable
            onPress={onOpenBudget}
            accessibilityRole="button"
            accessibilityLabel={`Ouvrir le budget de ${trip.title || 'ce voyage'}`}
            style={[
              styles.secondaryAction,
              { backgroundColor: theme.accentSoft, borderColor: theme.accentSoft },
            ]}
          >
            <Ionicons name="wallet-outline" size={16} color={theme.accentSoftText} />
            <Text style={[styles.secondaryActionText, { color: theme.accentSoftText }]}>
              Budget
            </Text>
          </Pressable>
        </View>

        {/* Actions secondaires : Modifier + Supprimer */}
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
  detailsPressable: {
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
  budgetSection: {
    gap: 6,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  primaryActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  primaryAction: {
    flex: 1.4,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  primaryActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryAction: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 10,
  },
  secondaryActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  action: {
    flex: 1,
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
