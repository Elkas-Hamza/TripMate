import React, { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { WebView } from 'react-native-webview';
import { buildRouteMapHtml } from './routeMapHtml';

const DEFAULT_REGION = {
  latitude: 31.7917,
  longitude: -7.0926,
  latitudeDelta: 7,
  longitudeDelta: 7,
};

function getRegion(points) {
  if (!Array.isArray(points) || points.length === 0) return DEFAULT_REGION;
  if (points.length === 1) {
    return {
      latitude: points[0].latitude,
      longitude: points[0].longitude,
      latitudeDelta: 0.08,
      longitudeDelta: 0.08,
    };
  }
  const latitudes = points.map((p) => p.latitude);
  const longitudes = points.map((p) => p.longitude);
  const minLat = Math.min(...latitudes);
  const maxLat = Math.max(...latitudes);
  const minLng = Math.min(...longitudes);
  const maxLng = Math.max(...longitudes);
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max((maxLat - minLat) * 1.4, 0.06),
    longitudeDelta: Math.max((maxLng - minLng) * 1.4, 0.06),
  };
}

function IosTripMap({ points, mapKey, theme, interactive }) {
  const mapRef = useRef(null);
  const region = useMemo(() => getRegion(points), [points]);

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

  const handleMapReady = () => {
    if (!mapRef.current || allCoords.length <= 1) return;
    if (typeof mapRef.current.fitToCoordinates === 'function') {
      mapRef.current.fitToCoordinates(allCoords, {
        edgePadding: { top: 44, right: 44, bottom: 44, left: 44 },
        animated: false,
      });
    }
  };

  return (
    <MapView
      key={mapKey}
      ref={mapRef}
      style={styles.map}
      initialRegion={region}
      scrollEnabled={interactive}
      zoomEnabled={interactive}
      rotateEnabled={interactive}
      pitchEnabled={interactive}
      onMapReady={handleMapReady}
    >
      {destinationCoords.length >= 2 ? (
        <Polyline
          coordinates={destinationCoords}
          strokeColor={theme?.accent || '#0F7A6C'}
          strokeWidth={3.5}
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
  );
}

export default function TripMapCanvas({ points = [], mapKey, theme, interactive = true }) {
  const [loadedKey, setLoadedKey] = useState(null);

  const html = useMemo(
    () =>
      buildRouteMapHtml(points, theme?.accent || '#0F7A6C', {
        interactive,
        connectDestinationsOnly: true,
      }),
    [points, theme?.accent, interactive]
  );

  if (Platform.OS === 'ios') {
    return (
      <IosTripMap
        points={points}
        mapKey={mapKey}
        theme={theme}
        interactive={interactive}
      />
    );
  }

  const isLoading = loadedKey !== mapKey;

  return (
    <View
      pointerEvents={interactive ? 'auto' : 'none'}
      style={[styles.container, { backgroundColor: theme?.surfaceAlt || '#E5E7EB' }]}
    >
      <WebView
        key={mapKey}
        source={{ html, baseUrl: 'https://tripmate.app/' }}
        style={styles.webview}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        mixedContentMode="compatibility"
        nestedScrollEnabled
        scrollEnabled={false}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        setSupportMultipleWindows={false}
        onLoadEnd={() => setLoadedKey(mapKey)}
      />
      {isLoading ? (
        <View
          pointerEvents="none"
          style={[
            styles.loaderOverlay,
            { backgroundColor: theme?.surfaceAlt || '#E5E7EB' },
          ]}
        >
          <ActivityIndicator size="small" color={theme?.accent || '#0F7A6C'} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  map: {
    width: '100%',
    height: '100%',
  },
  container: {
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  loaderOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
