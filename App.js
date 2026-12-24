import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/context/AuthContext';
import { ThemeProvider } from './src/theme/ThemeContext';
import { FavoritesProvider } from './src/context/FavoritesContext';
import { TripPlanningProvider } from './src/context/TripPlanningContext';
import RootNavigator from './src/navigation/RootNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ThemeProvider>
          <FavoritesProvider>
            <TripPlanningProvider>
              <RootNavigator />
            </TripPlanningProvider>
          </FavoritesProvider>
        </ThemeProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
