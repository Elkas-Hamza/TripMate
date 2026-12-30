import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';

export default function TripProgress({ step, totalSteps = 4 }) {
  const { theme } = useTheme();
  const safeTotal = Math.max(1, totalSteps);
  const progressPct = Math.min(100, Math.round((step / safeTotal) * 100));

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <Text style={[styles.label, { color: theme.textSecondary }]}>
          ÉTAPE {step} SUR {safeTotal}
        </Text>
        <Text style={[styles.label, { color: theme.textSecondary }]}>{progressPct}%</Text>
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: safeTotal, now: step }}
        style={[styles.track, { backgroundColor: theme.border }]}
      >
        <View
          style={[
            styles.fill,
            { backgroundColor: theme.accent, width: `${progressPct}%` },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
    marginTop: 20,
    marginBottom: 24,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
});
