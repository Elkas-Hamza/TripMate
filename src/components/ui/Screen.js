import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/ThemeContext';

export default function Screen({
  children,
  scroll = true,
  padded = true,
  keyboardShouldPersistTaps,
  contentContainerStyle,
  style,
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  if (!scroll) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.background }, style]}>
        <View
          style={[
            styles.flex,
            padded && styles.padded,
            { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 },
          ]}
        >
          {children}
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: theme.background }, style]}
      contentContainerStyle={[
        padded && styles.padded,
        { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 },
        contentContainerStyle,
      ]}
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  padded: {
    paddingHorizontal: 20,
  },
});
