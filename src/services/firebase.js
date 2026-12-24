import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, initializeAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getAuthPersistence } from './authPersistence';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

export const REQUIRED_FIREBASE_ENV_VARS = [
  'EXPO_PUBLIC_FIREBASE_API_KEY',
  'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
  'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
  'EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET',
  'EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
  'EXPO_PUBLIC_FIREBASE_APP_ID',
];

export function isFirebaseConfigured() {
  return REQUIRED_FIREBASE_ENV_VARS.every((name) => Boolean(process.env[name]?.trim()));
}

function firebaseConfigError() {
  const error = new Error(
    'Configuration Firebase manquante. Copiez .env.example vers .env et renseignez les variables EXPO_PUBLIC_FIREBASE_*.'
  );
  error.code = 'FIREBASE_NOT_CONFIGURED';
  return error;
}

export function getFirebaseApp() {
  if (!isFirebaseConfigured()) {
    throw firebaseConfigError();
  }
  if (getApps().length > 0) {
    return getApp();
  }
  return initializeApp(firebaseConfig);
}

let authInstance = null;

export function getFirebaseAuth() {
  if (authInstance) {
    return authInstance;
  }
  const app = getFirebaseApp();

  try {
    authInstance = initializeAuth(app, { persistence: getAuthPersistence() });
  } catch {
    // Auth was already initialized (e.g. Fast Refresh): reuse the existing instance.
    authInstance = getAuth(app);
  }
  return authInstance;
}

let firestoreInstance = null;

export function getFirebaseDb() {
  if (!firestoreInstance) {
    firestoreInstance = getFirestore(getFirebaseApp());
  }
  return firestoreInstance;
}
