import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DestinationImage from '../components/DestinationImage';
import IconButton from '../components/IconButton';
import ThemeToggleButton from '../components/ThemeToggleButton';
import { destinations } from '../data/destinations';
import { useTheme } from '../theme/ThemeContext';

const FILTERS = ['Tout', 'Montagnes', 'Îles', 'Plages'];

export default function ExplorerScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('Tout');

  const filteredDestinations = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return destinations.filter((destination) => {
      const matchesFilter =
        filter === 'Tout' ||
        destination.category === filter ||
        (filter === 'Plages' && destination.category === 'Îles');
      const matchesQuery =
        !normalizedQuery ||
        destination.name.toLowerCase().includes(normalizedQuery) ||
        destination.country.toLowerCase().includes(normalizedQuery);
      return matchesFilter && matchesQuery;
    });
  }, [filter, query]);

  const popularDestinations = destinations.slice(0, 2);

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: theme.text }]}>Explorer</Text>
          <View style={styles.headerActions}>
            <ThemeToggleButton />
            <IconButton name="heart-outline" onPress={() => navigation.navigate('Favoris')} />
          </View>
        </View>

        <View style={[styles.searchRow, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Ionicons name="search" size={21} color={theme.textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Ville ou pays..."
            placeholderTextColor={theme.textSecondary}
            style={[styles.searchInput, { color: theme.text }]}
            returnKeyType="search"
          />
          <View style={[styles.filterDivider, { backgroundColor: theme.border }]} />
          <Pressable
            onPress={() => setFilter(filter === 'Tout' ? 'Montagnes' : 'Tout')}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Changer les filtres"
          >
            <Ionicons name="options-outline" size={22} color={theme.text} />
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
        >
          {FILTERS.map((item) => {
            const selected = item === filter;
            return (
              <Pressable
                key={item}
                onPress={() => setFilter(item)}
                style={[
                  styles.filter,
                  {
                    backgroundColor: selected ? theme.accent : theme.surface,
                    borderColor: selected ? theme.accent : theme.chipBorder,
                  },
                ]}
              >
                <Text style={[styles.filterText, { color: selected ? theme.accentText : theme.text }]}>
                  {item}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {filter === 'Tout' && !query ? (
          <View style={styles.popularSection}>
            <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
              DESTINATIONS POPULAIRES
            </Text>
            <View style={styles.popularRow}>
              {popularDestinations.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => navigation.navigate('DestinationDetail', { destinationId: item.id })}
                  style={[styles.popularCard, { borderColor: theme.border }]}
                >
                  <DestinationImage source={item.image} />
                  <View style={styles.popularShade} />
                  <Text style={styles.popularName}>{item.name}</Text>
                  <View style={styles.popularFooter}>
                    <Text style={styles.popularCountry}>{item.country}</Text>
                    <View style={styles.rating}>
                      <Ionicons name="star" size={14} color={theme.accent} />
                      <Text style={[styles.ratingText, { color: theme.accent }]}>{item.rating}</Text>
                    </View>
                  </View>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        <Text style={[styles.resultsTitle, { color: theme.textSecondary }]}>RÉSULTATS</Text>
        <View style={[styles.resultsCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {filteredDestinations.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="search-outline" size={36} color={theme.textSecondary} />
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>Aucun résultat trouvé</Text>
            </View>
          ) : (
            filteredDestinations.map((item, index) => (
              <View key={item.id}>
                {index > 0 ? <View style={[styles.resultDivider, { backgroundColor: theme.border }]} /> : null}
                <Pressable
                  onPress={() => navigation.navigate('DestinationDetail', { destinationId: item.id })}
                  style={styles.resultRow}
                >
                  <View style={[styles.resultImage, { backgroundColor: theme.placeholder }]}>
                    <DestinationImage source={item.image} />
                  </View>
                  <View style={styles.resultText}>
                    <Text style={[styles.resultName, { color: theme.text }]}>{item.name}</Text>
                    <Text style={[styles.resultCountry, { color: theme.textSecondary }]}>{item.country}</Text>
                  </View>
                  <View style={styles.rating}>
                    <Ionicons name="star" size={15} color={theme.accent} />
                    <Text style={[styles.resultRating, { color: theme.text }]}>{item.rating}</Text>
                  </View>
                </Pressable>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
  },
  header: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchRow: {
    height: 58,
    borderWidth: 1,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    marginTop: 10,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 10,
    fontSize: 15,
  },
  filterDivider: {
    width: 1,
    height: 28,
    marginRight: 12,
  },
  filters: {
    gap: 8,
    paddingVertical: 14,
  },
  filter: {
    height: 42,
    borderWidth: 1,
    borderRadius: 21,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterText: {
    fontSize: 14,
    fontWeight: '600',
  },
  popularSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 10,
  },
  popularRow: {
    flexDirection: 'row',
    gap: 10,
  },
  popularCard: {
    flex: 1,
    height: 190,
    borderWidth: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  popularShade: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
  },
  popularName: {
    position: 'absolute',
    left: 12,
    bottom: 52,
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  popularFooter: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 10,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
  },
  popularCountry: {
    color: '#555555',
    fontSize: 13,
  },
  rating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingText: {
    fontSize: 13,
    fontWeight: '700',
  },
  resultsTitle: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  resultsCard: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
  },
  resultRow: {
    height: 92,
    flexDirection: 'row',
    alignItems: 'center',
  },
  resultDivider: {
    height: 1,
  },
  resultImage: {
    width: 72,
    height: 68,
    borderRadius: 10,
    overflow: 'hidden',
  },
  resultText: {
    flex: 1,
    marginLeft: 12,
  },
  resultName: {
    fontSize: 16,
    fontWeight: '700',
  },
  resultCountry: {
    fontSize: 13,
    marginTop: 2,
  },
  resultRating: {
    fontSize: 13,
  },
  empty: {
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 14,
    marginTop: 8,
  },
});
