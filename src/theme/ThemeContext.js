import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { darkTheme, lightTheme } from './theme';
import { useAuth } from '../context/AuthContext';
import { updateUserThemeMode } from '../services/firestore/users';

const STORAGE_KEY = 'tripmate.theme.mode';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const userThemeMode = user?.themeMode;
  const [mode, setModeState] = useState('light');

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (active && (stored === 'light' || stored === 'dark')) {
          setModeState(stored);
        }
      })
      .catch((error) => {
        console.warn('Préférence de thème illisible', error);
      });
    return () => {
      active = false;
    };
  }, []);

  // Applique la préférence de thème stockée dans le profil Firestore.
  useEffect(() => {
    if (userThemeMode !== 'light' && userThemeMode !== 'dark') return undefined;
    let active = true;
    Promise.resolve().then(() => {
      if (active) setModeState(userThemeMode);
    });
    AsyncStorage.setItem(STORAGE_KEY, userThemeMode).catch((error) => {
      console.warn('Impossible de mettre en cache le thème', error);
    });
    return () => {
      active = false;
    };
  }, [userId, userThemeMode]);

  const persistMode = useCallback(
    (nextMode) => {
      AsyncStorage.setItem(STORAGE_KEY, nextMode).catch((error) => {
        console.warn('Impossible d’enregistrer le thème', error);
      });
      if (userId) {
        updateUserThemeMode(userId, nextMode).catch((error) => {
          console.warn('Impossible de synchroniser le thème avec Firestore', error);
        });
      }
    },
    [userId]
  );

  const setMode = useCallback(
    (nextMode) => {
      setModeState(nextMode);
      persistMode(nextMode);
    },
    [persistMode]
  );

  const toggleMode = useCallback(() => {
    const nextMode = mode === 'light' ? 'dark' : 'light';
    setModeState(nextMode);
    persistMode(nextMode);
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
