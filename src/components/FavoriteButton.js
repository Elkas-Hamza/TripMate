import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';

export default function FavoriteButton({ active, onPress }) {
  const { theme } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={active ? 'Retirer des favoris' : 'Ajouter aux favoris'}
      hitSlop={8}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: theme.overlay, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Ionicons
        name={active ? 'heart' : 'heart-outline'}
        size={18}
        color={active ? theme.heart : theme.text}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
