import React, { useMemo, useRef } from 'react';
import { Platform, StyleSheet } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { WebView } from 'react-native-webview';
import { buildRouteMapHtml } from './routeMapHtml';

const DEFAULT_REGION = {
  latitude: 33.5731,
  longitude: -7.5898,
  latitudeDelta: 6,
  longitudeDelta: 6,
};

function getRegion(points) {
  if (points.length === 0) return DEFAULT_REGION;
  if (points.length === 1) {
    return {
      latitude: points[0].latitude,
      longitude: points[0].longitude,
      latitudeDelta: 0.04,
      longitudeDelta: 0.04,
    };
  }
  const latitudes = points.map((point) => point.latitude);
  const longitudes = points.map((point) => point.longitude);
  const minLat = Math.min(...latitudes);
  const maxLat = Math.max(...latitudes);
  const minLng = Math.min(...longitudes);
  const maxLng = Math.max(...longitudes);
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max((maxLat - minLat) * 1.05, 0.03),
    longitudeDelta: Math.max((maxLng - minLng) * 1.05, 0.03),
  };
}

function AppleMapsView({ points, mapKey, theme }) {
  const mapRef = useRef(null);
  const region = useMemo(() => getRegion(points), [points]);

  const handleRegionChangeComplete = (nextRegion) => {
    const maxLatDelta = region.latitudeDelta;
    const maxLngDelta = region.longitudeDelta;
    if (!nextRegion) return;
    const latDelta = Number(nextRegion.latitudeDelta);
    const lngDelta = Number(nextRegion.longitudeDelta);
    if (!Number.isFinite(latDelta) || !Number.isFinite(lngDelta)) return;

    const exceedsLat = latDelta > maxLatDelta * 1.01;
    const exceedsLng = lngDelta > maxLngDelta * 1.01;
    if (!exceedsLat && !exceedsLng) return;

    mapRef.current?.animateToRegion(region, 180);
  };

  return (
    <MapView
      key={mapKey}
      ref={mapRef}
      style={styles.map}
      initialRegion={region}
      scrollEnabled={false}
      zoomEnabled
      zoomTapEnabled={false}
      rotateEnabled={false}
      pitchEnabled={false}
      toolbarEnabled={false}
      onRegionChangeComplete={handleRegionChangeComplete}
    >
      {points.length >= 2 ? (
        <Polyline
          coordinates={points.map((point) => ({
            latitude: point.latitude,
            longitude: point.longitude,
          }))}
          strokeColor={theme?.accent || '#0F7A6C'}
          strokeWidth={4}
        />
      ) : null}
      {points.map((point) => (
        <Marker
          key={point.id}
          coordinate={{
            latitude: point.latitude,
            longitude: point.longitude,
          }}
          title={`${point.order}. ${point.title}`}
          description={point.subtitle}
          pinColor={point.color}
        />
      ))}
    </MapView>
  );
}

export default function DayRouteMap({ points = [], mapKey, theme }) {
  const html = useMemo(
    () => buildRouteMapHtml(points, theme?.accent),
    [points, theme?.accent]
  );

  if (Platform.OS === 'ios') {
    return <AppleMapsView points={points} mapKey={mapKey} theme={theme} />;
  }

  return (
    <WebView
      source={{ html, baseUrl: 'https://tripmate.app/' }}
      style={styles.webview}
      originWhitelist={['*']}
      javaScriptEnabled
      domStorageEnabled
      mixedContentMode="compatibility"
      scrollEnabled={false}
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
      setSupportMultipleWindows={false}
      androidLayerType="hardware"
    />
  );
}

const styles = StyleSheet.create({
  map: {
    width: '100%',
    height: '100%',
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});
