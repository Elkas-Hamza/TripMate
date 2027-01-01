import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { darkTheme, lightTheme } from './theme';
import { useAuth } from '../context/AuthContext';
import { updateUserThemeMode } from '../services/firestore/users';

const ThemeContext = createContext(null);

function normalizeMode(value) {
  return value === 'dark' ? 'dark' : 'light';
}

export function ThemeProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const profileMode = normalizeMode(user?.themeMode);
  const [localTheme, setLocalTheme] = useState(null);

  // Le thème vient du profil Firestore ; l'état local ne sert qu'à appliquer
  // immédiatement un changement en attendant la synchronisation Firestore.
  const mode =
    localTheme && localTheme.userId === userId ? localTheme.mode : profileMode;

  const persistMode = useCallback(
    (nextMode) => {
      const normalized = normalizeMode(nextMode);
      setLocalTheme({ userId, mode: normalized });
      if (userId) {
        updateUserThemeMode(userId, normalized).catch((error) => {
          console.warn('Impossible de synchroniser le thème avec Firestore', error);
        });
      }
    },
    [userId]
  );

  const setMode = useCallback(
    (nextMode) => {
      persistMode(nextMode);
    },
    [persistMode]
  );

  const toggleMode = useCallback(() => {
    persistMode(mode === 'light' ? 'dark' : 'light');
  }, [mode, persistMode]);

  const value = useMemo(
    () => ({ theme: mode === 'light' ? lightTheme : darkTheme, mode, setMode, toggleMode }),
    [mode, setMode, toggleMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme doit être utilisé dans un ThemeProvider');
  }
  return context;
}
