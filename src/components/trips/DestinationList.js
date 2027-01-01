import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import InputField from '../ui/InputField';
import LocationPickerModal from '../LocationPickerModal';
import { searchPlaces } from '../../services/placesApi';
import { useTheme } from '../../theme/ThemeContext';
import DestinationItem from './DestinationItem';

const SEARCH_DELAY_MS = 300;
const SEARCH_ERROR_MESSAGE =
  'Impossible de rechercher des destinations. Vérifiez votre connexion puis réessayez.';

function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('fr');
}

function openAttributionLink(url) {
  Linking.openURL(url).catch((error) => {
    console.warn('Impossible d’ouvrir le lien de crédit.', error);
  });
}

function isSameDestination(first, second) {
  const firstCity = normalize(first.city || first.name || first.place);
  const secondCity = normalize(second.city || second.name || second.place);
  if (!firstCity || firstCity !== secondCity) return false;

  const firstCountry = normalize(first.country);
  const secondCountry = normalize(second.country);
  return !firstCountry || !secondCountry || firstCountry === secondCountry;
}

function normalizePlaceResult(result) {
  if (
    !result ||
    result.id === undefined ||
    !Number.isFinite(result.latitude) ||
    !Number.isFinite(result.longitude)
  ) {
    return null;
  }

  const place = typeof result.place === 'string' ? result.place.trim() : '';
  const city = typeof result.city === 'string' ? result.city.trim() : '';
  const country = typeof result.country === 'string' ? result.country.trim() : '';
  const name = city || place;

  if (!name) return null;

  return {
    ...result,
    place,
    city,
    country,
    name,
    displayName:
      result.displayName || [place, city, country].filter(Boolean).join(', '),
  };
}

export default function DestinationList({
  selectedDestinations,
  onAdd,
  onRemove,
  onMove,
}) {
  const { theme } = useTheme();
  const [query, setQuery] = useState('');
  const searchQuery = query.trim();
  const [searchState, setSearchState] = useState({
    query: '',
    results: [],
    loading: false,
    error: '',
  });
  const [manualEntryVisible, setManualEntryVisible] = useState(false);
  const [mapPickerVisible, setMapPickerVisible] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualCountry, setManualCountry] = useState('');
  const [manualError, setManualError] = useState('');

  useEffect(() => {
    if (searchQuery.length < 2) return undefined;

    let active = true;
    const timeout = setTimeout(() => {
      let requestFailed = false;
      setSearchState({
        query: searchQuery,
        results: [],
        loading: true,
        error: '',
      });

      searchPlaces(searchQuery, {
        allowOpenMeteoFallback: true,
        onError: (error) => {
          requestFailed = true;
          console.warn('Recherche de destinations impossible', error);
        },
      })
        .then((results) => {
          if (active) {
            setSearchState({
              query: searchQuery,
              results: Array.isArray(results) ? results : [],
              loading: false,
              error: requestFailed ? SEARCH_ERROR_MESSAGE : '',
            });
          }
        })
        .catch((error) => {
          console.warn('Recherche de villes impossible', error);
          if (active) {
            setSearchState({
              query: searchQuery,
              results: [],
              loading: false,
              error: SEARCH_ERROR_MESSAGE,
            });
          }
        });
    }, SEARCH_DELAY_MS);

    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [searchQuery]);

  const isCurrentSearch = searchState.query === searchQuery;
  const loading =
    searchQuery.length >= 2 &&
    (!isCurrentSearch || searchState.loading);
  const searchError = isCurrentSearch ? searchState.error : '';

  const availableDestinations = useMemo(
    () => {
      const searchResults = isCurrentSearch ? searchState.results : [];
      const resultDestinations = [];

      searchResults
        .map(normalizePlaceResult)
        .filter(Boolean)
        .sort((first, second) => {
          const firstIsCity =
            normalize(first.place) && normalize(first.place) === normalize(first.city);
          const secondIsCity =
            normalize(second.place) && normalize(second.place) === normalize(second.city);
          return Number(secondIsCity) - Number(firstIsCity);
        })
        .forEach((destination) => {
          const duplicate = selectedDestinations.some(
            (selected) => selected.id === destination.id || isSameDestination(selected, destination)
          ) ||
            resultDestinations.some((item) => isSameDestination(item, destination));
          if (!duplicate) resultDestinations.push(destination);
        });

      return resultDestinations;
    },
    [isCurrentSearch, searchState.results, selectedDestinations]
  );

  const addDestination = (destination) => {
    onAdd(destination);
    setManualError('');
    setQuery('');
  };

  const handleSelectFromMap = (picked) => {
    setMapPickerVisible(false);
    if (!picked) return;

    const place = typeof picked.place === 'string' ? picked.place.trim() : '';
    const city = typeof picked.city === 'string' ? picked.city.trim() : '';
    const country = typeof picked.country === 'string' ? picked.country.trim() : '';
    const name = place || city || picked.shortLabel || 'Lieu sélectionné';

    const destination = {
      id:
        picked.id ||
        `map_${Number(picked.latitude).toFixed(5)}_${Number(picked.longitude).toFixed(5)}`,
      name,
      place: place || name,
      city,
      country,
      displayName: picked.displayName || picked.shortLabel || [name, city, country].filter(Boolean).join(', '),
      shortLabel: picked.shortLabel || picked.displayName || name,
      latitude: Number.isFinite(Number(picked.latitude)) ? Number(picked.latitude) : null,
      longitude: Number.isFinite(Number(picked.longitude)) ? Number(picked.longitude) : null,
      source: 'map',
    };

    const isDuplicate = selectedDestinations.some(
      (selected) => selected.id === destination.id || isSameDestination(selected, destination)
    );
    if (isDuplicate) {
      setManualError('Cette destination est déjà dans votre voyage.');
      return;
    }

    onAdd(destination);
    setManualError('');
  };

  const addManualDestination = () => {
    const name = manualName.trim();
    if (!name) {
      setManualError('Saisissez un nom de destination.');
      return;
    }

    const country = manualCountry.trim();
    const destination = {
      id: `manual_${normalize(name)}_${normalize(country) || 'sans-pays'}`,
      name,
      place: name,
      city: name,
      country,
      displayName: [name, country].filter(Boolean).join(', '),
      latitude: null,
      longitude: null,
      source: 'manual',
    };
    const isDuplicate = selectedDestinations.some((selected) =>
      isSameDestination(selected, destination)
    );

    if (isDuplicate) {
      setManualError('Cette destination est déjà dans votre itinéraire.');
      return;
    }

    onAdd(destination);
    setManualName('');
    setManualCountry('');
    setManualError('');
    setManualEntryVisible(false);
  };

  const lastDestinationWithCoords = (() => {
    const list = Array.isArray(selectedDestinations) ? selectedDestinations : [];
    for (let index = list.length - 1; index >= 0; index -= 1) {
      const item = list[index];
      const lat = Number(item?.latitude);
      const lng = Number(item?.longitude);
      if (
        item?.latitude !== null &&
        item?.latitude !== undefined &&
        item?.latitude !== '' &&
        item?.longitude !== null &&
        item?.longitude !== undefined &&
        item?.longitude !== '' &&
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        !(lat === 0 && lng === 0)
      ) {
        return { latitude: lat, longitude: lng };
      }
    }
    return null;
  })();

  return (
    <View>
      <InputField
        label="Rechercher une destination"
        value={query}
        onChangeText={setQuery}
        placeholder="Ville ou pays..."
        autoCapitalize="words"
        icon="search-outline"
      />
      {loading ? (
        <View style={styles.searchState}>
          <ActivityIndicator size="small" color={theme.accent} />
          <Text style={[styles.noResults, { color: theme.textSecondary }]}>
            Recherche des villes…
          </Text>
        </View>
      ) : searchError ? (
        <Text style={[styles.noResults, { color: theme.danger }]}>{searchError}</Text>
      ) : availableDestinations.length > 0 ? (
        <View style={styles.suggestions}>
          {availableDestinations.map((destination) => (
            <Pressable
              key={destination.id}
              onPress={() => addDestination(destination)}
              accessibilityRole="button"
              accessibilityLabel={`Ajouter ${destination.name}, ${destination.country}`}
              style={[styles.suggestion, { borderBottomColor: theme.border }]}
            >
              <View style={[styles.suggestionIcon, { backgroundColor: theme.accentSoft }]}>
                <Ionicons name="location-outline" size={18} color={theme.accentSoftText} />
              </View>
              <View style={styles.suggestionText}>
                <Text style={[styles.suggestionName, { color: theme.text }]}>
                  {destination.name}
                </Text>
                <Text style={[styles.suggestionCountry, { color: theme.textSecondary }]}>
                  {destination.country}
                </Text>
              </View>
              <Ionicons name="add-circle-outline" size={22} color={theme.accent} />
            </Pressable>
          ))}
        </View>
      ) : (
        <Text style={[styles.noResults, { color: theme.textSecondary }]}>
          {searchError
            ? searchError
            : searchQuery.length >= 2
              ? 'Aucune ville trouvée.'
              : 'Saisissez au moins 2 caractères pour rechercher une ville.'}
        </Text>
      )}

      {availableDestinations.some(
        (destination) => destination.source === 'open-meteo'
      ) ||
      selectedDestinations.some(
        (destination) => destination.source === 'open-meteo'
      ) ? (
        <Text style={[styles.attribution, { color: theme.textSecondary }]}>
          Données GeoNames via{' '}
          <Text
            accessibilityRole="link"
            onPress={() => openAttributionLink('https://open-meteo.com/')}
            style={styles.attributionLink}
          >
            Open-Meteo
          </Text>
          ; résultats présentés par TripMate.{' '}
          <Text
            accessibilityRole="link"
            onPress={() =>
              openAttributionLink('https://www.geonames.org/')
            }
            style={styles.attributionLink}
          >
            GeoNames
          </Text>
          {' · '}
          <Text
            accessibilityRole="link"
            onPress={() =>
              openAttributionLink('https://creativecommons.org/licenses/by/4.0/')
            }
            style={styles.attributionLink}
          >
            CC BY 4.0
          </Text>
          .
        </Text>
      ) : null}

      <View style={styles.actionRow}>
        <Pressable
          onPress={() => setMapPickerVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Choisir une destination sur la carte"
          style={[
            styles.mapPickButton,
            { backgroundColor: theme.accentSoft, borderColor: theme.accent },
          ]}
        >
          <Ionicons name="map-outline" size={18} color={theme.accentSoftText} />
          <Text style={[styles.mapPickText, { color: theme.accentSoftText }]}>
            Choisir sur la carte
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setManualEntryVisible((current) => !current)}
          accessibilityRole="button"
          accessibilityLabel="Saisir une destination manuellement"
          style={[styles.manualToggle, { borderColor: theme.border }]}
        >
          <Ionicons name="create-outline" size={18} color={theme.accent} />
          <Text style={[styles.manualToggleText, { color: theme.text }]}>
            {manualEntryVisible ? 'Masquer' : 'Saisir manuellement'}
          </Text>
        </Pressable>
      </View>

      <LocationPickerModal
        visible={mapPickerVisible}
        initialCenter={lastDestinationWithCoords}
        onClose={() => setMapPickerVisible(false)}
        onSelectLocation={handleSelectFromMap}
      />

      {manualEntryVisible ? (
        <View style={styles.manualEntry}>
          <InputField
            label="Nom de la destination"
            value={manualName}
            onChangeText={(value) => {
              setManualName(value);
              setManualError('');
            }}
            placeholder="Nom de la destination"
            autoCapitalize="words"
          />
          <InputField
            label="Pays (facultatif)"
            value={manualCountry}
            onChangeText={setManualCountry}
            placeholder="Pays"
            autoCapitalize="words"
          />
          <Pressable
            onPress={addManualDestination}
            accessibilityRole="button"
            style={[styles.manualAddButton, { backgroundColor: theme.accent }]}
          >
            <Text style={[styles.manualAddText, { color: theme.accentText }]}>
              Ajouter la destination
            </Text>
          </Pressable>
        </View>
      ) : null}

      {manualError ? (
        <Text style={[styles.noResults, { color: theme.danger }]}>{manualError}</Text>
      ) : null}

      <Text style={[styles.listTitle, { color: theme.text }]}>
        Votre itinéraire ({selectedDestinations.length})
      </Text>
      {selectedDestinations.length === 0 ? (
        <View style={[styles.empty, { borderColor: theme.border }]}>
          <Ionicons name="map-outline" size={23} color={theme.textSecondary} />
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
            Ajoutez au moins une destination pour continuer.
          </Text>
        </View>
      ) : (
        selectedDestinations.map((destination, index) => (
          <DestinationItem
            key={destination.id}
            destination={destination}
            index={index}
            count={selectedDestinations.length}
            onMove={onMove}
            onRemove={onRemove}
          />
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  suggestions: {
    marginTop: 8,
    marginBottom: 22,
  },
  searchState: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  mapPickButton: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 12,
  },
  mapPickText: {
    fontSize: 13,
    fontWeight: '700',
  },
  manualToggle: {
    alignSelf: 'flex-start',
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 12,
  },
  manualToggleText: {
    fontSize: 13,
    fontWeight: '600',
  },
  manualEntry: {
    gap: 12,
    marginBottom: 16,
  },
  manualAddButton: {
    minHeight: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  manualAddText: {
    fontSize: 14,
    fontWeight: '600',
  },
  suggestion: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  suggestionIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionText: {
    flex: 1,
    gap: 2,
  },
  suggestionName: {
    fontSize: 14,
    fontWeight: '600',
  },
  suggestionCountry: {
    fontSize: 12,
  },
  noResults: {
    fontSize: 13,
    paddingVertical: 12,
    marginBottom: 12,
  },
  attribution: {
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
    marginBottom: 12,
  },
  attributionLink: {
    textDecorationLine: 'underline',
    fontWeight: '600',
  },
  listTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 4,
    marginBottom: 12,
  },
  empty: {
    minHeight: 74,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 12,
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
  },
});
