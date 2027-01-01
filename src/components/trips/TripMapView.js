import React, { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/ThemeContext';
import { extractTripMapPoints } from '../../utils/tripPlanning';
import TripMapCanvas from './TripMapCanvas';

export default function TripMapView({
  destinations = [],
  activities = [],
  selectedDay = null,
  height = 220,
  title = 'Carte du voyage',
  onPressPickLocation,
  pickButtonLabel = 'Choisir sur la carte',
  emptyHint = 'Ajoutez une destination ou un lieu sur la carte pour visualiser votre trajet.',
  style,
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [fullscreen, setFullscreen] = useState(false);

  const points = useMemo(
    () => extractTripMapPoints({ destinations, activities, selectedDay }),
    [destinations, activities, selectedDay]
  );

  const mapKey = useMemo(() => {
    const coordsKey = points
      .map((p) => `${p.id}:${p.latitude.toFixed(4)},${p.longitude.toFixed(4)}`)
      .join('|');
    return `${theme.mode}|${selectedDay ?? 'all'}|${coordsKey}`;
  }, [points, selectedDay, theme.mode]);

  const destinationCount = points.filter((p) => p.kind === 'destination').length;
  const activityCount = points.filter((p) => p.kind === 'activity').length;

  return (
    <>
      <View
        style={[
          styles.wrapper,
          { backgroundColor: theme.surface, borderColor: theme.border },
          style,
        ]}
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Ionicons name="map-outline" size={18} color={theme.accent} />
            <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
              {title}
            </Text>
            {points.length > 0 ? (
              <View style={[styles.countPill, { backgroundColor: theme.accentSoft }]}>
                <Text style={[styles.countText, { color: theme.accentSoftText }]}>
                  {points.length} repère{points.length > 1 ? 's' : ''}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.headerRight}>
            {onPressPickLocation ? (
              <Pressable
                onPress={onPressPickLocation}
                accessibilityRole="button"
                style={[styles.pickBtn, { backgroundColor: theme.accentSoft }]}
              >
                <Ionicons name="pin-outline" size={14} color={theme.accentSoftText} />
                <Text style={[styles.pickBtnText, { color: theme.accentSoftText }]}>
                  {pickButtonLabel}
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={() => setFullscreen(true)}
              accessibilityRole="button"
              accessibilityLabel="Afficher la carte en plein écran"
              style={[styles.expandIconBtn, { backgroundColor: theme.accentSoft }]}
            >
              <Ionicons name="expand-outline" size={16} color={theme.accentSoftText} />
            </Pressable>
          </View>
        </View>

        <View style={[styles.mapBox, { height, backgroundColor: theme.surfaceAlt }]}>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <TripMapCanvas
              points={points}
              mapKey={`preview|${mapKey}`}
              theme={theme}
              interactive={false}
            />
          </View>

          <Pressable
            onPress={() => setFullscreen(true)}
            accessibilityRole="button"
            accessibilityLabel="Ouvrir la carte en plein écran"
            style={StyleSheet.absoluteFill}
          >
            <View
              style={[
                styles.fullscreenPill,
                { backgroundColor: theme.overlay, borderColor: theme.border },
              ]}
            >
              <Ionicons name="expand-outline" size={13} color={theme.text} />
              <Text style={[styles.fullscreenPillText, { color: theme.text }]}>
                Plein écran
              </Text>
            </View>
          </Pressable>

          {points.length === 0 ? (
            <View
              pointerEvents="none"
              style={[styles.emptyOverlay, { backgroundColor: theme.overlay }]}
            >
              <Ionicons name="location-outline" size={18} color={theme.accent} />
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                {emptyHint}
              </Text>
            </View>
          ) : null}
        </View>

        {points.length > 0 ? (
          <View style={[styles.legend, { borderTopColor: theme.border }]}>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: '#0F7A6C' }]} />
              <Text style={[styles.legendText, { color: theme.textSecondary }]}>
                {destinationCount} étape{destinationCount > 1 ? 's' : ''}
              </Text>
            </View>
            {activityCount > 0 ? (
              <View style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: '#3B82F6' }]} />
                <Text style={[styles.legendText, { color: theme.textSecondary }]}>
                  {activityCount} activité{activityCount > 1 ? 's' : ''} localisée
                  {activityCount > 1 ? 's' : ''}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>

      <Modal
        visible={fullscreen}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setFullscreen(false)}
      >
        <View style={[styles.modalContainer, { backgroundColor: theme.background }]}>
          <View
            style={[
              styles.modalHeader,
              {
                paddingTop: insets.top + 10,
                backgroundColor: theme.surface,
                borderBottomColor: theme.border,
              },
            ]}
          >
            <View style={styles.modalHeaderLeft}>
              <Ionicons name="map-outline" size={20} color={theme.accent} />
              <Text style={[styles.modalTitle, { color: theme.text }]} numberOfLines={1}>
                {title}
              </Text>
              {points.length > 0 ? (
                <View style={[styles.countPill, { backgroundColor: theme.accentSoft }]}>
                  <Text style={[styles.countText, { color: theme.accentSoftText }]}>
                    {points.length} repère{points.length > 1 ? 's' : ''}
                  </Text>
                </View>
              ) : null}
            </View>

            <Pressable
              onPress={() => setFullscreen(false)}
              accessibilityRole="button"
              accessibilityLabel="Fermer la carte plein écran"
              style={[styles.closeBtn, { backgroundColor: theme.surfaceAlt }]}
            >
              <Ionicons name="close" size={20} color={theme.text} />
            </Pressable>
          </View>

          <View style={[styles.modalMapWrap, { backgroundColor: theme.surfaceAlt }]}>
            {fullscreen ? (
              <TripMapCanvas
                points={points}
                mapKey={`fullscreen|${mapKey}`}
                theme={theme}
                interactive
              />
            ) : null}

            {points.length === 0 ? (
              <View
                pointerEvents="none"
                style={[styles.emptyOverlay, { backgroundColor: theme.overlay }]}
              >
                <Ionicons name="location-outline" size={18} color={theme.accent} />
                <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                  {emptyHint}
                </Text>
              </View>
            ) : null}
          </View>

          {points.length > 0 ? (
            <View
              style={[
                styles.modalLegend,
                {
                  paddingBottom: insets.bottom + 12,
                  backgroundColor: theme.surface,
                  borderTopColor: theme.border,
                },
              ]}
            >
              <View style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: '#0F7A6C' }]} />
                <Text style={[styles.legendText, { color: theme.textSecondary }]}>
                  {destinationCount} étape{destinationCount > 1 ? 's' : ''}
                </Text>
              </View>
              {activityCount > 0 ? (
                <View style={styles.legendItem}>
                  <View style={[styles.dot, { backgroundColor: '#3B82F6' }]} />
                  <Text style={[styles.legendText, { color: theme.textSecondary }]}>
                    {activityCount} activité{activityCount > 1 ? 's' : ''} localisée
                    {activityCount > 1 ? 's' : ''}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  countPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  countText: {
    fontSize: 11,
    fontWeight: '700',
  },
  pickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  pickBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  expandIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapBox: {
    width: '100%',
    position: 'relative',
  },
  fullscreenPill: {
    position: 'absolute',
    right: 10,
    top: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  fullscreenPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  emptyOverlay: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  emptyText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '500',
  },
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  modalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    flexShrink: 1,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalMapWrap: {
    flex: 1,
    position: 'relative',
  },
  modalLegend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
  },
});
