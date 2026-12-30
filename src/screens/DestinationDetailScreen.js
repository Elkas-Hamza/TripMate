import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DestinationImage from '../components/DestinationImage';
import IconButton from '../components/IconButton';
import FavoriteButton from '../components/FavoriteButton';
import ThemeToggleButton from '../components/ThemeToggleButton';
import { useFavorites } from '../context/FavoritesContext';
import { getDestination } from '../data/destinations';
import { fetchTripWeather } from '../services/weather';
import { useTheme } from '../theme/ThemeContext';

const WEEKDAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

function weatherIcon(code) {
  if (code == null) return 'cloudy-outline';
  if (code === 0) return 'sunny-outline';
  if (code <= 3) return 'partly-sunny-outline';
  if (code >= 45 && code <= 48) return 'cloudy-outline';
  if (code >= 51 && code <= 67) return 'rainy-outline';
  if (code >= 71 && code <= 77) return 'snow-outline';
  if (code >= 95) return 'thunderstorm-outline';
  return 'partly-sunny-outline';
}

export default function DestinationDetailScreen({ navigation, route }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { isFavorite, toggleFavorite } = useFavorites();
  const destination =
    getDestination(route.params?.destinationId) || route.params?.destination;
  const [weather, setWeather] = useState(null);
  const hasCoordinates =
    Number.isFinite(destination?.latitude) && Number.isFinite(destination?.longitude);
  const [weatherLoading, setWeatherLoading] = useState(Boolean(destination && hasCoordinates));
  const dates = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 4);
    return { start, end };
  }, []);

  useEffect(() => {
    if (!destination || !hasCoordinates) return;

    let active = true;
    fetchTripWeather({
      latitude: destination.latitude,
      longitude: destination.longitude,
      startDate: dates.start,
      endDate: dates.end,
    })
      .then((result) => {
        if (active) setWeather(result);
      })
      .catch((error) => {
        console.warn('Open-Meteo indisponible', error);
        if (active) setWeather(null);
      })
      .finally(() => {
        if (active) setWeatherLoading(false);
      });
    return () => {
      active = false;
    };
  }, [destination, dates, hasCoordinates]);

  if (!destination) {
    return (
      <View style={[styles.screen, styles.missing, { backgroundColor: theme.background }]}>
        <IconButton name="arrow-back" onPress={() => navigation.goBack()} />
        <Text style={[styles.missingText, { color: theme.text }]}>Destination introuvable</Text>
      </View>
    );
  }

  const forecast = weather?.forecast?.length
    ? weather.forecast.slice(0, 5)
    : [];

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <View style={styles.hero}>
          <DestinationImage source={destination.image} />
          <View style={styles.heroShade} />
          <View style={[styles.heroHeader, { paddingTop: insets.top + 8 }]}>
            <IconButton name="arrow-back" onPress={() => navigation.goBack()} />
            <View style={styles.heroActions}>
              <ThemeToggleButton />
              <FavoriteButton
                active={isFavorite(destination.id)}
                onPress={() => toggleFavorite(destination.id)}
              />
            </View>
          </View>
          <View style={styles.heroFooter}>
            <Text style={styles.heroTitle}>
              {destination.name || destination.city || destination.place || 'Destination'}
            </Text>
            <Text style={styles.heroCountry}>
              {[
                destination.countryCode
                  ? `${destination.country || 'Pays'} (${destination.countryCode})`
                  : destination.country,
                destination.region,
              ]
                .filter(Boolean)
                .join(' · ') || 'Informations de localisation indisponibles'}
            </Text>
          </View>
        </View>

        <View style={[styles.infoCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={styles.infoItem}>
            <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>CAPITALE</Text>
            <Text style={[styles.infoValue, { color: theme.text }]}>
              {destination.capital || 'Non renseignée'}
            </Text>
          </View>
          <View style={[styles.infoDivider, { backgroundColor: theme.border }]} />
          <View style={styles.infoItem}>
            <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>LANGUE</Text>
            <Text style={[styles.infoValue, { color: theme.text }]}>
              {destination.language || 'Non renseignée'}
            </Text>
          </View>
          <View style={[styles.infoDivider, { backgroundColor: theme.border }]} />
          <View style={styles.infoItem}>
            <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>MONNAIE</Text>
            <Text style={[styles.infoValue, { color: theme.text }]}>
              {destination.currency || 'Non renseignée'}
            </Text>
          </View>
        </View>

        <View style={styles.content}>
          <View style={styles.weatherHeader}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>PRÉVISIONS MÉTÉO</Text>
            <Text style={[styles.provider, { color: theme.textSecondary }]}>Open-Meteo</Text>
          </View>
          <View style={[styles.weatherCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            {weatherLoading ? (
              <View style={styles.weatherState}>
                <Text style={[styles.weatherStateText, { color: theme.textSecondary }]}>Chargement météo...</Text>
              </View>
            ) : !hasCoordinates ? (
              <View style={styles.weatherState}>
                <Text style={[styles.weatherStateText, { color: theme.textSecondary }]}>
                  Prévisions indisponibles pour cette destination
                </Text>
              </View>
            ) : forecast.length ? (
              forecast.map((day, index) => {
                const date = new Date(`${day.date}T12:00:00`);
                return (
                  <View key={day.date}>
                    {index > 0 ? <View style={[styles.weatherDivider, { backgroundColor: theme.border }]} /> : null}
                    <View style={styles.weatherRow}>
                      <Text style={[styles.dayName, { color: theme.text }]}>
                        {index === 0 ? 'Aujourd’hui' : WEEKDAYS[date.getDay()]}
                      </Text>
                      <Ionicons name={weatherIcon(day.weatherCode)} size={22} color={theme.accent} />
                      <View style={styles.temperature}>
                        <Text style={[styles.minTemp, { color: theme.textSecondary }]}>
                          {day.min}°
                        </Text>
                        <Text style={[styles.maxTemp, { color: theme.text }]}>
                          {day.max}°
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })
            ) : (
              <View style={styles.weatherState}>
                <Ionicons name="cloud-offline-outline" size={30} color={theme.textSecondary} />
                <Text style={[styles.weatherStateText, { color: theme.textSecondary }]}>
                  Prévisions indisponibles
                </Text>
              </View>
            )}
          </View>

          <Text style={[styles.sectionTitle, { color: theme.text, marginTop: 20 }]}>À PROPOS</Text>
          <View style={[styles.descriptionCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.description, { color: theme.textSecondary }]}>
              {destination.description || 'Aucune description disponible pour cette destination.'}
            </Text>
          </View>

          <Pressable style={[styles.primaryButton, { backgroundColor: theme.accent }]}>
            <Text style={[styles.primaryButtonText, { color: theme.accentText }]}>
              Ajouter au voyage
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  missing: {
    padding: 20,
  },
  missingText: {
    marginTop: 20,
    fontSize: 18,
  },
  hero: {
    height: 265,
    overflow: 'hidden',
  },
  heroShade: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
  },
  heroHeader: {
    position: 'absolute',
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  heroActions: {
    flexDirection: 'row',
    gap: 8,
  },
  heroFooter: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 18,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '700',
  },
  heroCountry: {
    color: '#FFFFFF',
    fontSize: 15,
    marginTop: 4,
  },
  infoCard: {
    minHeight: 82,
    marginHorizontal: 20,
    marginTop: -6,
    borderWidth: 1,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  infoItem: {
    flex: 1,
  },
  infoDivider: {
    width: 1,
    height: 44,
  },
  infoLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 5,
  },
  content: {
    paddingHorizontal: 20,
  },
  weatherHeader: {
    marginTop: 18,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  provider: {
    fontSize: 12,
  },
  weatherCard: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
  },
  weatherRow: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
  },
  weatherDivider: {
    height: 1,
  },
  dayName: {
    flex: 1,
    fontSize: 15,
  },
  temperature: {
    width: 64,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  minTemp: {
    fontSize: 15,
  },
  maxTemp: {
    fontSize: 17,
    fontWeight: '700',
  },
  weatherState: {
    height: 130,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weatherStateText: {
    fontSize: 14,
    marginTop: 8,
  },
  descriptionCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginTop: 8,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
  },
  primaryButton: {
    height: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
