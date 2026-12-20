import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { FavoritesProvider } from './src/context/FavoritesContext';
import HomeScreen from './src/screens/HomeScreen';
import FavoritesScreen from './src/screens/FavoritesScreen';
import ExplorerScreen from './src/screens/ExplorerScreen';
import DestinationDetailScreen from './src/screens/DestinationDetailScreen';
import PlaceholderScreen from './src/screens/PlaceholderScreen';
import ItineraryScreen from './src/screens/ItineraryScreen';
import BudgetScreen from './src/screens/BudgetScreen';
import { TripPlanningProvider } from './src/context/TripPlanningContext';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const TAB_ICONS = {
  Accueil: 'home-outline',
  Explorer: 'compass-outline',
  'Mes voyages': 'briefcase-outline',
  Itinéraire: 'calendar-outline',
  Budget: 'wallet-outline',
  Profil: 'person-outline',
};

const TripsScreen = () => <PlaceholderScreen title="Mes voyages" />;
const ProfileScreen = () => <PlaceholderScreen title="Profil" />;

function MainTabs() {
  const { theme } = useTheme();

  return (
    <Tab.Navigator
      initialRouteName="Accueil"
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarStyle: { backgroundColor: theme.tabBar, borderTopColor: theme.border },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '500' },
        tabBarIcon: ({ color, size }) => (
          <Ionicons name={TAB_ICONS[route.name]} size={size} color={color} />
        ),
      })}
    >
      <Tab.Screen name="Accueil" component={HomeScreen} />
      <Tab.Screen name="Explorer" component={ExplorerScreen} />
      <Tab.Screen name="Mes voyages" component={TripsScreen} />
      <Tab.Screen name="Itinéraire" component={ItineraryScreen} />
      <Tab.Screen name="Budget" component={BudgetScreen} />
      <Tab.Screen name="Profil" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

function AppNavigator() {
  const { theme } = useTheme();

  return (
    <NavigationContainer theme={theme.mode === 'dark' ? DarkTheme : DefaultTheme}>
      <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.background },
        }}
      >
        <Stack.Screen name="Main" component={MainTabs} />
        <Stack.Screen name="Favoris" component={FavoritesScreen} />
        <Stack.Screen name="DestinationDetail" component={DestinationDetailScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <FavoritesProvider>
          <TripPlanningProvider>
            <AppNavigator />
          </TripPlanningProvider>
        </FavoritesProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
