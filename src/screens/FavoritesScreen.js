import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
import { useCatalog } from '../hooks/useCatalog';
import { useHomeTrips } from '../hooks/useHomeTrips';
import AddToTripSheet from '../components/trips/AddToTripSheet';
import DestinationImage from '../components/DestinationImage';
import IconButton from '../components/IconButton';
import Skeleton from '../components/ui/Skeleton';
import ThemeToggleButton from '../components/ThemeToggleButton';

export default function FavoritesScreen({ navigation }) {
  const { theme } = useTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { favoriteIds, toggleFavorite, isReady, error } = useFavorites();
  const { destinations } = useCatalog();
  const { trips } = useHomeTrips();
  const [menuDestination, setMenuDestination] = useState(null);
  const [pickerDestination, setPickerDestination] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  const favorites = useMemo(
    () =>
      favoriteIds
        .map((id) => destinations.find((destination) => destination.id === id))
        .filter(Boolean),
    [favoriteIds, destinations]
  );

  const openDetail = (destination) => {
    if (destination.source === 'trip' || destination.tripId) {
      navigation.navigate('DestinationDetail', {
        tripId: destination.tripId || destination.id,
        trip: destination.trip,
      });
      return;
    }
    navigation.navigate('DestinationDetail', {
      destinationId: destination.id,
      destination,
    });
  };

  const renderEmpty = () => {
    if (!isReady) {
      return (
        <View style={styles.skeletonRow}>
          <Skeleton height={190} radius={16} style={styles.skeletonItem} />
          <Skeleton height={190} radius={16} style={styles.skeletonItem} />
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.empty}>
          <Ionicons name="cloud-offline-outline" size={40} color={theme.danger} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            Impossible de charger vos favoris
          </Text>
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
            Vérifiez votre connexion puis revenez sur cet écran.
          </Text>
        </View>
      );
    }

    return (
      <View style={styles.empty}>
        <Ionicons name="heart-outline" size={40} color={theme.textSecondary} />
        <Text style={[styles.emptyTitle, { color: theme.text }]}>Aucune destination enregistrée</Text>
        <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
          Ajoutez une destination depuis l’accueil ou l’écran Explorer.
        </Text>
      </View>
    );
  };

  const noticeColors = {
    error: [theme.dangerSoft, theme.danger],
    success: [theme.accentSoft, theme.accentSoftText],
    info: [theme.surfaceAlt, theme.text],
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background, paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <IconButton name="arrow-back" onPress={() => navigation.goBack()} />
        <Text style={[styles.title, { color: theme.text }]}>Favoris</Text>
        <ThemeToggleButton />
      </View>

      {notice ? (
        <Pressable
          onPress={() => setNotice(null)}
          style={[styles.notice, { backgroundColor: noticeColors[notice.type][0] }]}
        >
          <Text style={[styles.noticeText, { color: noticeColors[notice.type][1] }]}>{notice.text}</Text>
        </Pressable>
      ) : null}

      {isReady && !error && favorites.length > 0 ? (
        <Text style={[styles.count, { color: theme.textSecondary }]}>
          {favorites.length} destination{favorites.length > 1 ? 's' : ''} enregistrée{favorites.length > 1 ? 's' : ''}
        </Text>
      ) : null}

      <FlatList
        data={isReady && !error ? favorites : []}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={styles.column}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={renderEmpty}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => openDetail(item)}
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
                onPress={() => setMenuDestination(item)}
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

      <Modal
        transparent
        animationType="slide"
        visible={Boolean(menuDestination)}
        onRequestClose={() => setMenuDestination(null)}
      >
        <Pressable style={styles.backdrop} onPress={() => setMenuDestination(null)} />
        <View style={[styles.sheet, { backgroundColor: theme.surface, paddingBottom: insets.bottom + 16 }]}>
          <View style={[styles.grab, { backgroundColor: theme.border }]} />
          <Text style={[styles.sheetTitle, { color: theme.text }]}>{menuDestination?.name}</Text>
          <Pressable
            onPress={() => {
              const destination = menuDestination;
              setMenuDestination(null);
              openDetail(destination);
            }}
            style={[styles.sheetRow, { borderColor: theme.border }]}
          >
            <Text style={[styles.sheetRowTitle, { color: theme.text }]}>Voir la destination</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              const destination = menuDestination;
              setMenuDestination(null);
              setPickerDestination(destination);
            }}
            style={[styles.sheetRow, { borderColor: theme.border }]}
          >
            <Text style={[styles.sheetRowTitle, { color: theme.text }]}>Ajouter à un voyage</Text>
            <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} />
          </Pressable>
          <Pressable
            onPress={() => {
              const destination = menuDestination;
              setMenuDestination(null);
              toggleFavorite(destination.id);
            }}
            style={[styles.sheetRow, { borderColor: theme.border }]}
          >
            <Text style={[styles.sheetRowTitle, { color: theme.danger }]}>Retirer des favoris</Text>
          </Pressable>
          <Pressable onPress={() => setMenuDestination(null)} style={styles.sheetCancel}>
            <Text style={[styles.sheetCancelText, { color: theme.textSecondary }]}>Annuler</Text>
          </Pressable>
        </View>
      </Modal>

      <AddToTripSheet
        visible={Boolean(pickerDestination)}
        destination={pickerDestination}
        trips={trips}
        userId={user?.id}
        onClose={() => setPickerDestination(null)}
        onCreateTrip={() => navigation.navigate('CreateTrip')}
        onResult={setNotice}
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
    marginBottom: 8,
  },
  title: {
    flex: 1,
    fontSize: 26,
    fontWeight: '700',
    marginLeft: 14,
  },
  notice: {
    marginHorizontal: 20,
    marginBottom: 14,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  noticeText: {
    fontSize: 14,
    fontWeight: '600',
  },
  count: {
    fontSize: 13,
    paddingHorizontal: 20,
    marginBottom: 14,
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
  skeletonRow: {
    flexDirection: 'row',
    gap: 16,
  },
  skeletonItem: {
    flex: 1,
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
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  grab: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginTop: 10,
  },
  sheetRowTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  sheetCancel: {
    alignItems: 'center',
    paddingVertical: 14,
  },
  sheetCancelText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
