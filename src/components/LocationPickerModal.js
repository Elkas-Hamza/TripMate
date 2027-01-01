import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Modal,
  StyleSheet,
  ActivityIndicator,
  Keyboard,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { searchPlaces, reverseGeocode } from '../services/placesApi';

// Position par défaut : Casablanca, Maroc
const DEFAULT_REGION = {
  latitude: 33.5731,
  longitude: -7.5898,
  latitudeDelta: 0.25,
  longitudeDelta: 0.25,
};

// Extraire des coordonnées depuis un lien Google Maps (ex: .../@33.5731,-7.5898,15z)
const extractCoordsFromUrl = (text) => {
  const match = text.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (match) {
    return {
      latitude: parseFloat(match[1]),
      longitude: parseFloat(match[2]),
    };
  }
  const qMatch = text.match(/[?&](?:q|ll)=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (qMatch) {
    return {
      latitude: parseFloat(qMatch[1]),
      longitude: parseFloat(qMatch[2]),
    };
  }
  return null;
};

const hasValidCoordinates = (item) => {
  if (!item) return false;
  if (
    item.latitude === null ||
    item.latitude === undefined ||
    item.latitude === '' ||
    item.longitude === null ||
    item.longitude === undefined ||
    item.longitude === ''
  ) {
    return false;
  }
  const lat = Number(item.latitude);
  const lng = Number(item.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return !(lat === 0 && lng === 0);
};

function buildInitialState(initialLocation, initialCenter) {
  if (hasValidCoordinates(initialLocation)) {
    const lat = Number(initialLocation.latitude);
    const lng = Number(initialLocation.longitude);
    const placeLabel =
      initialLocation.place ||
      initialLocation.shortLabel ||
      initialLocation.city ||
      initialLocation.displayName ||
      'Lieu sélectionné';
    const picked = {
      latitude: lat,
      longitude: lng,
      place: placeLabel,
      city: initialLocation.city || '',
      country: initialLocation.country || '',
      shortLabel: initialLocation.shortLabel || placeLabel,
      displayName: initialLocation.displayName || placeLabel,
    };
    return {
      picked,
      query: picked.shortLabel,
      region: {
        latitude: lat,
        longitude: lng,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05,
      },
      lookupName: '',
    };
  }

  const fallbackName = String(
    initialLocation?.shortLabel ||
      initialLocation?.place ||
      initialLocation?.city ||
      initialLocation?.displayName ||
      ''
  ).trim();

  const region = hasValidCoordinates(initialCenter)
    ? {
        latitude: Number(initialCenter.latitude),
        longitude: Number(initialCenter.longitude),
        latitudeDelta: 0.12,
        longitudeDelta: 0.12,
      }
    : DEFAULT_REGION;

  return {
    picked: null,
    query: fallbackName,
    region,
    lookupName: fallbackName,
  };
}

function LocationPickerContent({
  onClose,
  onSelectLocation,
  initialLocation,
  initialCenter,
}) {
  const { theme } = useTheme();
  const isDark = theme.mode === 'dark';
  const mapRef = useRef(null);
  const debounceTimer = useRef(null);

  const initial = buildInitialState(initialLocation, initialCenter);

  const colors = {
    bg: theme.background || (isDark ? '#0F172A' : '#F8FAFC'),
    card: theme.card || theme.tabBar || (isDark ? '#1E293B' : '#FFFFFF'),
    text: theme.text || (isDark ? '#F1F5F9' : '#0F172A'),
    textMuted: theme.textSecondary || (isDark ? '#94A3B8' : '#64748B'),
    border: theme.border || (isDark ? '#334155' : '#E2E8F0'),
    accent: theme.accent || '#2563EB',
  };

  const [query, setQuery] = useState(initial.query);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(Boolean(initial.lookupName));
  const [searched, setSearched] = useState(false);
  const [picked, setPicked] = useState(initial.picked);
  const [initialRegion] = useState(initial.region);
  const lookupNameRef = useRef(initial.lookupName);

  useEffect(() => {
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, []);

  useEffect(() => {
    const nameToLookup = lookupNameRef.current;
    if (!nameToLookup) return undefined;

    let cancelled = false;
    searchPlaces(nameToLookup)
      .then((items) => {
        if (cancelled) return;
        const first = Array.isArray(items) ? items[0] : null;
        if (first && hasValidCoordinates(first)) {
          const region = {
            latitude: Number(first.latitude),
            longitude: Number(first.longitude),
            latitudeDelta: 0.05,
            longitudeDelta: 0.05,
          };
          setPicked(first);
          setQuery(first.shortLabel || nameToLookup);
          mapRef.current?.animateToRegion(region, 450);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const runSearch = async (text) => {
    const trimmed = text.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearched(false);
      return;
    }

    // Si l'utilisateur colle un lien avec des coordonnées GPS
    const coords = extractCoordsFromUrl(trimmed);
    if (coords) {
      setLoading(true);
      setResults([]);
      const info = await reverseGeocode(coords.latitude, coords.longitude);
      setPicked(info);
      setQuery(info.shortLabel);
      mapRef.current?.animateToRegion(
        {
          latitude: info.latitude,
          longitude: info.longitude,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        },
        600
      );
      setLoading(false);
      setSearched(true);
      Keyboard.dismiss();
      return;
    }

    setLoading(true);
    const items = await searchPlaces(trimmed);
    setResults(items);
    setSearched(true);
    setLoading(false);
  };

  const handleTextChange = (text) => {
    setQuery(text);
    setSearched(false);

    if (debounceTimer.current) clearTimeout(debounceTimer.current);

    if (text.trim().length < 2) {
      setResults([]);
      return;
    }

    // Attend 450ms après la dernière frappe avant d'appeler l'API
    debounceTimer.current = setTimeout(() => {
      runSearch(text);
    }, 450);
  };

  const handleChooseSuggestion = (item) => {
    Keyboard.dismiss();
    setPicked(item);
    setResults([]);
    setSearched(false);
    setQuery(item.shortLabel);
    mapRef.current?.animateToRegion(
      {
        latitude: item.latitude,
        longitude: item.longitude,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05,
      },
      600
    );
  };

  const handleMapPress = async (event) => {
    Keyboard.dismiss();
    const { latitude, longitude } = event.nativeEvent.coordinate;
    setLoading(true);
    setResults([]);
    setSearched(false);
    const info = await reverseGeocode(latitude, longitude);
    setPicked(info);
    setQuery(info.shortLabel);
    setLoading(false);
  };

  const handleConfirm = () => {
    if (!picked) return;
    Keyboard.dismiss();
    onSelectLocation(picked);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Header (tap pour fermer le clavier) */}
      <View
        style={[styles.header, { backgroundColor: colors.card, borderColor: colors.border }]}
        onTouchStart={() => Keyboard.dismiss()}
      >
        <TouchableOpacity onPress={onClose}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Choisir un lieu
        </Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Barre de recherche */}
      <View style={styles.searchWrapper}>
        <View
          style={[
            styles.searchBar,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search-outline" size={18} color={colors.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Rechercher un lieu, ville ou coller un lien..."
            placeholderTextColor={colors.textMuted}
            value={query}
            onChangeText={handleTextChange}
            onSubmitEditing={() => {
              Keyboard.dismiss();
              runSearch(query);
            }}
            returnKeyType="search"
            autoCorrect={false}
          />
          {loading ? (
            <ActivityIndicator size="small" color={colors.accent} />
          ) : query.length > 0 ? (
            <TouchableOpacity
              onPress={() => {
                setQuery('');
                setResults([]);
                setSearched(false);
              }}
            >
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Liste des suggestions */}
        {results.length > 0 && (
          <FlatList
            data={results}
            keyExtractor={(item) => item.id}
            style={[
              styles.resultsList,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[styles.resultItem, { borderColor: colors.border }]}
                onPress={() => handleChooseSuggestion(item)}
              >
                <Ionicons name="location-outline" size={18} color={colors.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.resultPlace, { color: colors.text }]} numberOfLines={1}>
                    {item.place}
                  </Text>
                  <Text style={[styles.resultSub, { color: colors.textMuted }]} numberOfLines={1}>
                    {[item.city, item.country].filter(Boolean).join(', ')}
                  </Text>
                </View>
              </TouchableOpacity>
            )}
          />
        )}

        {/* Message si aucun résultat */}
        {searched && !loading && results.length === 0 && !picked && (
          <View
            style={[
              styles.emptyResultBox,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.emptyResultText, { color: colors.textMuted }]}>
              Aucun résultat trouvé. Essayez un autre nom ou appuyez sur la carte.
            </Text>
          </View>
        )}
      </View>

      {/* Carte interactive (le clavier se ferme dès qu'on la touche ou déplace) */}
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={initialRegion}
        onPress={handleMapPress}
        onPanDrag={() => Keyboard.dismiss()}
      >
        {picked && (
          <Marker
            coordinate={{
              latitude: picked.latitude,
              longitude: picked.longitude,
            }}
            title={picked.place}
            description={[picked.city, picked.country].filter(Boolean).join(', ')}
          />
        )}
      </MapView>

      {/* Panneau de confirmation en bas */}
      <View
        style={[
          styles.bottomCard,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        {picked ? (
          <>
            <View style={styles.pickedInfo}>
              <Text style={[styles.pickedPlace, { color: colors.text }]}>
                {picked.place}
              </Text>
              <Text style={[styles.pickedMeta, { color: colors.textMuted }]}>
                {[
                  picked.city ? `Ville : ${picked.city}` : null,
                  picked.country ? `Pays : ${picked.country}` : null,
                ]
                  .filter(Boolean)
                  .join('  •  ') || 'Appuyez ailleurs sur la carte pour changer'}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.confirmBtn, { backgroundColor: colors.accent }]}
              onPress={handleConfirm}
            >
              <Text style={styles.confirmBtnText}>Confirmer ce lieu</Text>
            </TouchableOpacity>
          </>
        ) : (
          <Text style={[styles.hintText, { color: colors.textMuted }]}>
            Recherchez un lieu ci-dessus ou appuyez directement sur la carte pour placer un repère.
          </Text>
        )}
      </View>
    </View>
  );
}

export default function LocationPickerModal({
  visible,
  onClose,
  onSelectLocation,
  initialLocation = null,
  initialCenter = null,
}) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? (
        <LocationPickerContent
          onClose={onClose}
          onSelectLocation={onSelectLocation}
          initialLocation={initialLocation}
          initialCenter={initialCenter}
        />
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 50,
    paddingBottom: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    zIndex: 20,
  },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  searchWrapper: {
    position: 'absolute',
    top: 102,
    left: 14,
    right: 14,
    zIndex: 30,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  searchInput: { flex: 1, fontSize: 14 },
  resultsList: {
    marginTop: 6,
    borderRadius: 12,
    borderWidth: 1,
    maxHeight: 220,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 5,
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderBottomWidth: 0.5,
  },
  resultPlace: { fontSize: 14, fontWeight: '600' },
  resultSub: { fontSize: 12, marginTop: 1 },
  emptyResultBox: {
    marginTop: 6,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  emptyResultText: { fontSize: 13, textAlign: 'center' },
  map: { flex: 1 },
  bottomCard: {
    padding: 16,
    borderTopWidth: 1,
    elevation: 8,
  },
  pickedInfo: { marginBottom: 12 },
  pickedPlace: { fontSize: 16, fontWeight: '700' },
  pickedMeta: { fontSize: 13, marginTop: 3 },
  confirmBtn: {
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  confirmBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  hintText: { fontSize: 13, textAlign: 'center', paddingVertical: 8 },
});
