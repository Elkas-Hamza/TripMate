import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';

export default function Tabs({ items, value, onChange, scrollable = false, style }) {
  const { theme } = useTheme();

  const content = items.map((item) => {
    const selected = item.key === value;
    return (
      <Pressable
        key={item.key}
        onPress={() => onChange(item.key)}
        accessibilityRole="tab"
        accessibilityState={{ selected }}
        style={[
          styles.item,
          selected && { backgroundColor: theme.surface },
        ]}
      >
        <Text
          style={[
            styles.label,
            { color: selected ? theme.text : theme.textSecondary },
            selected && styles.labelSelected,
          ]}
        >
          {item.label}
        </Text>
      </Pressable>
    );
  });

  if (scrollable) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.track, { backgroundColor: theme.placeholder }, style]}
        contentContainerStyle={styles.scrollContent}
      >
        {content}
      </ScrollView>
    );
  }

  return (
    <View style={[styles.track, { backgroundColor: theme.placeholder }, style]}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
  },
  scrollContent: {
    gap: 4,
  },
  item: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
    borderRadius: 9,
  },
  label: {
    fontSize: 13,
  },
  labelSelected: {
    fontWeight: '600',
  },
});
