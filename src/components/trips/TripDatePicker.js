import React, { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

function startOfDay(date) {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

function formatDate(date) {
  return date.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function sameDay(first, second) {
  return Boolean(
    first &&
      second &&
      first.getFullYear() === second.getFullYear() &&
      first.getMonth() === second.getMonth() &&
      first.getDate() === second.getDate()
  );
}

function WebCalendar({ value, minimumDate, onSelect }) {
  const { theme } = useTheme();
  const [visibleMonth, setVisibleMonth] = useState(
    new Date(value.getFullYear(), value.getMonth(), 1)
  );
  const days = useMemo(() => {
    const firstDay = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
    const offset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(
      visibleMonth.getFullYear(),
      visibleMonth.getMonth() + 1,
      0
    ).getDate();

    return [
      ...Array(offset).fill(null),
      ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
    ];
  }, [visibleMonth]);

  const changeMonth = (amount) => {
    setVisibleMonth(
      (current) => new Date(current.getFullYear(), current.getMonth() + amount, 1)
    );
  };

  return (
    <View style={[styles.calendar, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.monthHeader}>
        <Pressable
          onPress={() => changeMonth(-1)}
          accessibilityRole="button"
          accessibilityLabel="Mois précédent"
          hitSlop={8}
          style={styles.monthButton}
        >
          <Ionicons name="chevron-back" size={18} color={theme.text} />
        </Pressable>
        <Text style={[styles.monthTitle, { color: theme.text }]}>
          {MONTHS[visibleMonth.getMonth()]} {visibleMonth.getFullYear()}
        </Text>
        <Pressable
          onPress={() => changeMonth(1)}
          accessibilityRole="button"
          accessibilityLabel="Mois suivant"
          hitSlop={8}
          style={styles.monthButton}
        >
          <Ionicons name="chevron-forward" size={18} color={theme.text} />
        </Pressable>
      </View>
      <View style={styles.calendarRow}>
        {WEEKDAYS.map((weekday, index) => (
          <Text key={`${weekday}-${index}`} style={[styles.weekday, { color: theme.textSecondary }]}>
            {weekday}
          </Text>
        ))}
      </View>
      <View style={styles.daysGrid}>
        {days.map((day, index) => {
          if (day === null) {
            return <View key={`blank-${index}`} style={styles.dayCell} />;
          }

          const date = new Date(
            visibleMonth.getFullYear(),
            visibleMonth.getMonth(),
            day
          );
          const selected = sameDay(value, date);
          const disabled = minimumDate && startOfDay(date) < startOfDay(minimumDate);

          return (
            <Pressable
              key={day}
              disabled={disabled}
              onPress={() => onSelect(date)}
              accessibilityRole="button"
              accessibilityLabel={formatDate(date)}
              accessibilityState={{ selected, disabled: Boolean(disabled) }}
              style={[
                styles.dayCell,
                selected && { backgroundColor: theme.accent },
                disabled && styles.disabledDay,
              ]}
            >
              <Text
                style={[
                  styles.dayText,
                  { color: selected ? theme.accentText : disabled ? theme.placeholder : theme.text },
                ]}
              >
                {day}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TripDatePicker({
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  error,
}) {
  const { theme } = useTheme();
  const [activeField, setActiveField] = useState(null);

  const selectedDate = activeField === 'start' ? startDate : endDate;
  const pickerValue = selectedDate || startDate || startOfDay(new Date());
  const minimumDate = activeField === 'end' ? startDate || undefined : undefined;

  const openPicker = (field) => {
    setActiveField(field);
  };

  const selectDate = (date) => {
    const selected = startOfDay(date);
    if (activeField === 'start') {
      onStartDateChange(selected);
      if (endDate && startOfDay(endDate) < selected) {
        onEndDateChange(null);
      }
    } else if (activeField === 'end') {
      if (!startDate || selected >= startOfDay(startDate)) {
        onEndDateChange(selected);
      }
    }

    if (Platform.OS !== 'ios') {
      setActiveField(null);
    }
  };

  const renderDateField = (field, label, value, icon) => (
    <Pressable
      onPress={() => openPicker(field)}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value ? formatDate(value) : 'Choisir une date'}`}
      style={[
        styles.dateField,
        { backgroundColor: theme.surface, borderColor: error ? theme.danger : theme.border },
        activeField === field && { borderColor: theme.accent },
      ]}
    >
      <Ionicons name={icon} size={20} color={theme.accent} />
      <View style={styles.dateFieldText}>
        <Text style={[styles.dateLabel, { color: theme.textSecondary }]}>{label}</Text>
        <Text style={[styles.dateValue, { color: value ? theme.text : theme.textSecondary }]}>
          {value ? formatDate(value) : 'Choisir une date'}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} />
    </Pressable>
  );

  return (
    <View style={styles.container}>
      {renderDateField('start', 'Départ', startDate, 'airplane-outline')}
      {renderDateField('end', 'Retour', endDate, 'home-outline')}
      {error ? <Text style={[styles.error, { color: theme.danger }]}>{error}</Text> : null}

      {activeField && Platform.OS === 'web' ? (
        <WebCalendar
          key={activeField}
          value={pickerValue}
          minimumDate={minimumDate}
          onSelect={selectDate}
        />
      ) : null}

      {activeField && Platform.OS !== 'web' ? (
        <View style={[styles.nativePicker, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <DateTimePicker
            value={pickerValue}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            minimumDate={minimumDate}
            onChange={(event, date) => {
              if (event.type === 'dismissed') {
                setActiveField(null);
              } else if (date) {
                selectDate(date);
              }
            }}
            locale="fr-FR"
            themeVariant={theme.mode}
            accentColor={theme.accent}
          />
          {Platform.OS === 'ios' ? (
            <Pressable
              onPress={() => setActiveField(null)}
              accessibilityRole="button"
              style={[styles.doneButton, { backgroundColor: theme.accent }]}
            >
              <Text style={[styles.doneButtonText, { color: theme.accentText }]}>Terminé</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  dateField: {
    minHeight: 72,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  dateFieldText: {
    flex: 1,
    gap: 4,
  },
  dateLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  dateValue: {
    fontSize: 15,
    fontWeight: '600',
  },
  error: {
    fontSize: 13,
  },
  nativePicker: {
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    padding: 8,
  },
  doneButton: {
    alignSelf: 'stretch',
    alignItems: 'center',
    borderRadius: 10,
    paddingVertical: 10,
    marginHorizontal: 8,
    marginBottom: 8,
  },
  doneButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  calendar: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  monthButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: {
    fontSize: 15,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  calendarRow: {
    flexDirection: 'row',
  },
  weekday: {
    width: '14.2857%',
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    paddingVertical: 8,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.2857%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  disabledDay: {
    opacity: 0.4,
  },
  dayText: {
    fontSize: 14,
  },
});
