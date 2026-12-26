import React, { useMemo } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';

const ROW_HEIGHT = 86;

export default function DestinationItem({
  destination,
  index,
  count,
  onMove,
  onRemove,
}) {
  const { theme } = useTheme();
  const responder = useMemo(
    () =>
      PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 8,
      onPanResponderRelease: (_, gesture) => {
        const targetIndex = Math.max(
          0,
          Math.min(count - 1, index + Math.round(gesture.dy / ROW_HEIGHT))
        );
        if (targetIndex !== index) {
          onMove(destination.id, targetIndex);
        }
      },
      }),
    [count, destination.id, index, onMove]
  );

  const moveBy = (amount) => {
    onMove(destination.id, Math.max(0, Math.min(count - 1, index + amount)));
  };

  return (
    <View style={[styles.item, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View
        {...responder.panHandlers}
        accessible
        accessibilityRole="button"
        accessibilityLabel={`Réorganiser l’étape ${index + 1}, ${destination.name}`}
        style={styles.dragHandle}
      >
        <Ionicons name="reorder-three-outline" size={22} color={theme.textSecondary} />
      </View>
      <View style={[styles.number, { backgroundColor: theme.accentSoft }]}>
        <Text style={[styles.numberText, { color: theme.accentSoftText }]}>{index + 1}</Text>
      </View>
      <View style={styles.destination}>
        <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
          {destination.name}
        </Text>
        <Text style={[styles.country, { color: theme.textSecondary }]} numberOfLines={1}>
          {destination.country}
        </Text>
      </View>
      <View style={styles.actions}>
        <Pressable
          onPress={() => moveBy(-1)}
          disabled={index === 0}
          accessibilityRole="button"
          accessibilityLabel={`Monter ${destination.name}`}
          hitSlop={4}
        >
          <Ionicons
            name="chevron-up"
            size={19}
            color={index === 0 ? theme.border : theme.textSecondary}
          />
        </Pressable>
        <Pressable
          onPress={() => moveBy(1)}
          disabled={index === count - 1}
          accessibilityRole="button"
          accessibilityLabel={`Descendre ${destination.name}`}
          hitSlop={4}
        >
          <Ionicons
            name="chevron-down"
            size={19}
            color={index === count - 1 ? theme.border : theme.textSecondary}
          />
        </Pressable>
        <Pressable
          onPress={() => onRemove(destination.id)}
          accessibilityRole="button"
          accessibilityLabel={`Retirer ${destination.name}`}
          hitSlop={6}
        >
          <Ionicons name="close-circle-outline" size={21} color={theme.danger} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  item: {
    minHeight: 76,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  dragHandle: {
    width: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberText: {
    fontSize: 14,
    fontWeight: '700',
  },
  destination: {
    flex: 1,
    gap: 3,
  },
  name: {
    fontSize: 14,
    fontWeight: '700',
  },
  country: {
    fontSize: 12,
  },
  actions: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 2,
  },
});
