import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import {
  addFavorite,
  removeFavorite,
  subscribeFavorites,
} from '../services/firestore/favorites';

const FavoritesContext = createContext(null);

export function FavoritesProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  // Remonte le provider interne quand l'utilisateur change pour repartir d'un état vide.
  return (
    <FavoritesProviderInner key={userId ?? 'guest'} userId={userId}>
      {children}
    </FavoritesProviderInner>
  );
}

function FavoritesProviderInner({ userId, children }) {
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!userId) return undefined;

    let active = true;
    let unsubscribe = () => {};

    try {
      unsubscribe = subscribeFavorites(
        userId,
        (ids) => {
          if (!active) return;
          setFavoriteIds(ids);
          setError(null);
          setIsReady(true);
        },
        (snapshotError) => {
          if (!active) return;
          console.warn('Chargement des favoris Firestore impossible', snapshotError);
          setError(snapshotError);
          setIsReady(true);
        }
      );
    } catch (loadError) {
      Promise.resolve().then(() => {
        if (!active) return;
        console.warn('Abonnement aux favoris impossible', loadError);
        setError(loadError);
        setIsReady(true);
      });
    }

    return () => {
      active = false;
      unsubscribe();
    };
  }, [userId]);

  const toggleFavorite = useCallback(
    async (id) => {
      if (!userId) return;

      const wasFavorite = favoriteIds.includes(id);
      setError(null);
      setFavoriteIds((current) =>
        current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
      );

      try {
        if (wasFavorite) {
          await removeFavorite(userId, id);
        } else {
          await addFavorite(userId, id);
        }
      } catch (saveError) {
        console.warn('Enregistrement du favori impossible', saveError);
        setError(saveError);
        setFavoriteIds((current) =>
          wasFavorite
            ? current.includes(id)
              ? current
              : [...current, id]
            : current.filter((item) => item !== id)
        );
      }
    },
    [favoriteIds, userId]
  );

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
