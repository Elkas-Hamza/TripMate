import AsyncStorage from '@react-native-async-storage/async-storage';
import { getReactNativePersistence } from 'firebase/auth';

export function getAuthPersistence() {
  return getReactNativePersistence(AsyncStorage);
}
