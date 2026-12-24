/**
 * Persistance de l'identifiant de l'utilisateur connecté.
 *
 * Natif : expo-secure-store (Keychain iOS / Keystore Android).
 * Web : AsyncStorage (SecureStore n'existe pas sur le web).
 */
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const SESSION_KEY = 'tripmate.session.userId';
const isNative = Platform.OS !== 'web';

export async function getSessionUserId() {
  const raw = isNative
    ? await SecureStore.getItemAsync(SESSION_KEY)
    : await AsyncStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function setSessionUserId(id) {
  const value = String(id);
  if (isNative) {
    await SecureStore.setItemAsync(SESSION_KEY, value);
  } else {
    await AsyncStorage.setItem(SESSION_KEY, value);
  }
}

export async function clearSessionUserId() {
  if (isNative) {
    await SecureStore.deleteItemAsync(SESSION_KEY);
  } else {
    await AsyncStorage.removeItem(SESSION_KEY);
  }
}
