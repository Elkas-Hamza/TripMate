import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

/**
 * Remplaçant de react-native-maps sur le web (la librairie n'a pas de support
 * web et casse le bundle). Le resolver Metro de metro.config.js redirige
 * `react-native-maps` vers ce fichier uniquement pour la plateforme web.
 */
export function Marker() {
  return null;
}

export function Polyline() {
  return null;
}

export default function MapPlaceholder({ style }) {
  return (
    <View style={[styles.map, style]}>
      <Text style={styles.text}>Carte indisponible sur le web</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  map: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E6E8E6',
  },
  text: {
    fontSize: 13,
    color: '#6B6B66',
  },
});
