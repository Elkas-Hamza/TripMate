import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@tripmate/favorites';
const DEFAULT_FAVORITE_IDS = ['kyoto', 'santorin', 'lisbonne', 'reykjavik'];

const FavoritesContext = createContext(null);

export function FavoritesProvider({ children }) {
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => setFavoriteIds(stored ? JSON.parse(stored) : DEFAULT_FAVORITE_IDS))
      .catch((loadError) => {
        setError(loadError);
        setFavoriteIds(DEFAULT_FAVORITE_IDS);
      })
      .finally(() => setIsReady(true));
  }, []);

  useEffect(() => {
    if (!isReady) {
      return;
    }
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(favoriteIds)).catch((saveError) => {
      setError(saveError);
    });
  }, [favoriteIds, isReady]);

  const toggleFavorite = useCallback((id) => {
    setFavoriteIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  }, []);

  const value = useMemo(
    () => ({
      favoriteIds,
      isReady,
      error,
      toggleFavorite,
      isFavorite: (id) => favoriteIds.includes(id),
    }),
    [favoriteIds, isReady, error, toggleFavorite]
  );

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  const context = useContext(FavoritesContext);
  if (!context) {
    throw new Error('useFavorites doit être utilisé dans un FavoritesProvider');
  }
  return context;
}
