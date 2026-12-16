import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';

const TABS = [
  { key: 'explorer', label: 'Explorer', icon: 'compass-outline' },
  { key: 'trips', label: 'Mes voyages', icon: 'briefcase-outline' },
  { key: 'itinerary', label: 'Itinéraire', icon: 'calendar-outline' },
  { key: 'budget', label: 'Budget', icon: 'wallet-outline' },
  { key: 'profile', label: 'Profil', icon: 'person-outline' },
];

export default function BottomTabBar({ activeKey = 'explorer' }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: theme.tabBar, borderTopColor: theme.border, paddingBottom: insets.bottom },
      ]}
    >
      {TABS.map((tab) => {
        const active = tab.key === activeKey;
        const color = active ? theme.accent : theme.textSecondary;
        return (
          <Pressable key={tab.key} style={styles.item} accessibilityRole="tab">
            <Ionicons name={tab.icon} size={22} color={color} />
            <Text style={[styles.label, { color }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 8,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  label: {
    fontSize: 11,
    fontWeight: '500',
  },
});
