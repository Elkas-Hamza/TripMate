import React, { useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { extractTripMapPoints } from '../../utils/tripPlanning';

const DEFAULT_REGION = {
  latitude: 33.5731,
  longitude: -7.5898,
  latitudeDelta: 6,
  longitudeDelta: 6,
};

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
  const mapRef = useRef(null);

  const points = useMemo(
    () => extractTripMapPoints({ destinations, activities, selectedDay }),
    [destinations, activities, selectedDay]
  );

  const destinationCoords = useMemo(
    () =>
      points
        .filter((p) => p.kind === 'destination')
        .map((p) => ({ latitude: p.latitude, longitude: p.longitude })),
    [points]
  );

  const allCoords = useMemo(
    () => points.map((p) => ({ latitude: p.latitude, longitude: p.longitude })),
    [points]
  );

  const initialRegion = useMemo(() => {
    if (allCoords.length === 0) return DEFAULT_REGION;
    return {
      latitude: allCoords[0].latitude,
      longitude: allCoords[0].longitude,
      latitudeDelta: 0.35,
      longitudeDelta: 0.35,
    };
  }, [allCoords]);

  useEffect(() => {
    if (!mapRef.current || allCoords.length === 0) return;

    const timer = setTimeout(() => {
      if (!mapRef.current) return;
      if (allCoords.length === 1) {
        mapRef.current.animateToRegion(
          {
            latitude: allCoords[0].latitude,
            longitude: allCoords[0].longitude,
            latitudeDelta: 0.18,
            longitudeDelta: 0.18,
          },
          450
        );
      } else if (typeof mapRef.current.fitToCoordinates === 'function') {
        mapRef.current.fitToCoordinates(allCoords, {
          edgePadding: { top: 44, right: 44, bottom: 44, left: 44 },
          animated: true,
        });
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [allCoords]);

  const destinationCount = points.filter((p) => p.kind === 'destination').length;
  const activityCount = points.filter((p) => p.kind === 'activity').length;

  return (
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
          <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
          {points.length > 0 ? (
            <View style={[styles.countPill, { backgroundColor: theme.accentSoft }]}>
              <Text style={[styles.countText, { color: theme.accentSoftText }]}>
                {points.length} repère{points.length > 1 ? 's' : ''}
              </Text>
            </View>
          ) : null}
        </View>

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
      </View>

      <View style={[styles.mapBox, { height }]}>
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={initialRegion}
        >
          {destinationCoords.length >= 2 ? (
            <Polyline
              coordinates={destinationCoords}
              strokeColor={theme.accent}
              strokeWidth={3}
            />
          ) : null}

          {points.map((point) => (
            <Marker
              key={point.id}
              coordinate={{
                latitude: point.latitude,
                longitude: point.longitude,
              }}
              title={
                point.kind === 'destination'
                  ? `${point.order}. ${point.title}`
                  : point.title
              }
              description={point.subtitle}
              pinColor={point.color}
            />
          ))}
        </MapView>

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
    flexWrap: 'wrap',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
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
  mapBox: {
    width: '100%',
    position: 'relative',
  },
  map: {
    ...StyleSheet.absoluteFillObject,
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
});
