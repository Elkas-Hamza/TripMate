import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';

const HEIGHTS = { sm: 40, md: 48, lg: 54 };

export default function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconPosition = 'left',
  loading = false,
  loadingTitle,
  disabled = false,
  fullWidth = true,
  style,
  textStyle,
  accessibilityLabel,
}) {
  const { theme } = useTheme();
  const isDisabled = disabled || loading;

  const palette = {
    primary: {
      backgroundColor: theme.accent,
      borderColor: theme.accent,
      color: theme.accentText,
    },
    secondary: {
      backgroundColor: theme.surface,
      borderColor: theme.chipBorder,
      color: theme.text,
    },
    ghost: {
      backgroundColor: 'transparent',
      borderColor: 'transparent',
      color: theme.link,
    },
    danger: {
      backgroundColor: theme.dangerSoft,
      borderColor: theme.dangerSoft,
      color: theme.danger,
    },
  }[variant];

  const colors = isDisabled
    ? { backgroundColor: theme.placeholder, borderColor: theme.border, color: theme.textSecondary }
    : palette;

  const iconSize = size === 'sm' ? 16 : 18;
  const iconElement = icon ? (
    <Ionicons name={icon} size={iconSize} color={colors.color} />
  ) : null;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        {
          height: HEIGHTS[size],
          backgroundColor: colors.backgroundColor,
          borderColor: colors.borderColor,
          opacity: pressed && !isDisabled ? 0.8 : 1,
        },
        fullWidth && styles.fullWidth,
        style,
      ]}
    >
      {loading ? (
        <View style={styles.content}>
          <ActivityIndicator color={colors.color} />
          {loadingTitle ? (
            <Text
              numberOfLines={1}
              style={[styles.label, { color: colors.color, fontSize: size === 'sm' ? 14 : 15 }, textStyle]}
            >
              {loadingTitle}
            </Text>
          ) : null}
        </View>
      ) : (
        <View style={styles.content}>
          {iconPosition === 'left' ? iconElement : null}
          <Text
            numberOfLines={1}
            style={[
              styles.label,
              { color: colors.color, fontSize: size === 'sm' ? 14 : 15 },
              textStyle,
            ]}
          >
            {title}
          </Text>
          {iconPosition === 'right' ? iconElement : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  label: {
    fontWeight: '600',
  },
});
