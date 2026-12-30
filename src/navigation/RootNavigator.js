import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import MainTabs from './MainTabs';
import FavoritesScreen from '../screens/FavoritesScreen';
import DestinationDetailScreen from '../screens/DestinationDetailScreen';
import CreateTripScreen from '../screens/trips/CreateTripScreen';
import ItineraryScreen from '../screens/ItineraryScreen';
import BudgetScreen from '../screens/BudgetScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import SignupScreen from '../screens/auth/SignupScreen';

const Stack = createNativeStackNavigator();

function BootScreen() {
  const { theme } = useTheme();
  return (
    <View style={[styles.boot, { backgroundColor: theme.background }]}>
      <ActivityIndicator color={theme.accent} />
    </View>
  );
}

export default function RootNavigator() {
  const { theme } = useTheme();
  const { initializing, isAuthenticated } = useAuth();

  if (initializing) {
    return <BootScreen />;
  }

  return (
    <NavigationContainer theme={theme.mode === 'dark' ? DarkTheme : DefaultTheme}>
      <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.background },
        }}
      >
        {isAuthenticated ? (
          <>
            <Stack.Screen name="Main" component={MainTabs} />
            <Stack.Screen name="Favoris" component={FavoritesScreen} />
            <Stack.Screen name="DestinationDetail" component={DestinationDetailScreen} />
            <Stack.Screen name="CreateTrip" component={CreateTripScreen} />
            <Stack.Screen name="TripItinerary" component={ItineraryScreen} />
            <Stack.Screen name="Budget" component={BudgetScreen} />
          </>
        ) : (
          <>
            <Stack.Screen name="Connexion" component={LoginScreen} />
            <Stack.Screen name="Inscription" component={SignupScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
