import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

export default function DestinationImage({ source, style }) {
  const { theme } = useTheme();

  if (source) {
    return <Image source={source} style={[styles.image, style]} resizeMode="cover" />;
  }

  return <View style={[styles.image, { backgroundColor: theme.placeholder }, style]} />;
}

const styles = StyleSheet.create({
  image: {
    width: '100%',
    height: '100%',
  },
});
