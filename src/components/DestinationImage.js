import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

// Accepte une URL texte ou un objet image venant de Firestore ({ uri } ou { url }).
function normalizeImageSource(source) {
  if (!source) return null;
  if (typeof source === 'number') return source;
  if (typeof source === 'string') {
    const uri = source.trim();
    return uri ? { uri } : null;
  }
  if (typeof source === 'object') {
    const uri = source.uri || source.url || source.src;
    return typeof uri === 'string' && uri.trim() ? { uri: uri.trim() } : null;
  }
  return null;
}

export default function DestinationImage({ source, style }) {
  const { theme } = useTheme();
  const imageSource = normalizeImageSource(source);

  if (imageSource) {
    return <Image source={imageSource} style={[styles.image, style]} resizeMode="cover" />;
  }

  return <View style={[styles.image, { backgroundColor: theme.placeholder }, style]} />;
}

const styles = StyleSheet.create({
  image: {
    width: '100%',
    height: '100%',
  },
});
