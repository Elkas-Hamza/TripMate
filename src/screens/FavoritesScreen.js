import React from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { useFavorites } from '../context/FavoritesContext';
import { destinations } from '../data/destinations';
import DestinationImage from '../components/DestinationImage';
import IconButton from '../components/IconButton';
import ThemeToggleButton from '../components/ThemeToggleButton';

export default function FavoritesScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { favoriteIds, toggleFavorite } = useFavorites();

  const favorites = favoriteIds
    .map((id) => destinations.find((destination) => destination.id === id))
    .filter(Boolean);

  const openMenu = (destination) => {
    Alert.alert(destination.name, undefined, [
      {
        text: 'Retirer des favoris',
        style: 'destructive',
        onPress: () => toggleFavorite(destination.id),
      },
      { text: 'Annuler', style: 'cancel' },
    ]);
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background, paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <IconButton name="arrow-back" onPress={() => navigation.goBack()} />
        <Text style={[styles.title, { color: theme.text }]}>Favoris</Text>
        <ThemeToggleButton />
      </View>

      <FlatList
        data={favorites}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={styles.column}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="heart-outline" size={40} color={theme.textSecondary} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>Aucune destination enregistrée</Text>
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              Ajoutez une destination depuis l’accueil ou l’écran Explorer.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => navigation.navigate('DestinationDetail', { destinationId: item.id })}
            style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <View style={styles.imageWrap}>
              <DestinationImage source={item.image} />
            </View>
            <View style={styles.cardFooter}>
              <View style={styles.cardText}>
                <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={[styles.cardSubtitle, { color: theme.textSecondary }]} numberOfLines={1}>
                  {item.country}
                </Text>
              </View>
              <Pressable
                onPress={() => openMenu(item)}
                accessibilityRole="button"
                accessibilityLabel={`Options pour ${item.name}`}
                hitSlop={8}
              >
                <Ionicons name="ellipsis-horizontal" size={20} color={theme.textSecondary} />
              </Pressable>
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  title: {
    flex: 1,
    fontSize: 26,
    fontWeight: '700',
    marginLeft: 14,
  },
  list: {
    paddingHorizontal: 20,
    gap: 16,
  },
  column: {
    gap: 16,
  },
  card: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  imageWrap: {
    height: 150,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
  },
  cardText: {
    flex: 1,
    marginRight: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  cardSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  empty: {
    alignItems: 'center',
    paddingTop: 80,
    paddingHorizontal: 32,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 8,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
  },
});
