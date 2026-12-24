import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { getFirebaseDb } from '../firebase';

const UPDATABLE_FIELDS = ['fullName', 'email', 'phoneNumber', 'bio'];

function userRef(uid) {
  return doc(getFirebaseDb(), 'users', uid);
}

export function normalizeUser(uid, data) {
  const now = new Date().toISOString();
  return {
    id: uid,
    fullName: data?.fullName ?? '',
    email: data?.email ?? '',
    phoneNumber: data?.phoneNumber ?? null,
    bio: data?.bio ?? null,
    themeMode: data?.themeMode === 'dark' ? 'dark' : 'light',
    createdAt: data?.createdAt ?? now,
    updatedAt: data?.updatedAt ?? data?.createdAt ?? now,
  };
}

export async function getUserProfile(uid) {
  const snapshot = await getDoc(userRef(uid));
  if (!snapshot.exists()) return null;
  return normalizeUser(uid, snapshot.data());
}

export async function createUserProfile(uid, { fullName, email, themeMode = 'light' }) {
  const now = new Date().toISOString();
  const profile = {
    fullName: String(fullName || '').trim(),
    email: String(email || '').trim().toLowerCase(),
    phoneNumber: null,
    bio: null,
    themeMode: themeMode === 'dark' ? 'dark' : 'light',
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(userRef(uid), profile, { merge: true });
  return normalizeUser(uid, profile);
}

export async function ensureUserProfile(uid, { fullName, email }) {
  const existing = await getUserProfile(uid);
  if (existing) return existing;
  return createUserProfile(uid, { fullName, email });
}

export async function updateUserProfile(uid, changes) {
  const updates = {};

  for (const field of UPDATABLE_FIELDS) {
    if (changes[field] === undefined) continue;
    if (field === 'fullName') {
      updates.fullName = String(changes.fullName).trim();
    } else if (field === 'email') {
      updates.email = String(changes.email).trim().toLowerCase();
    } else {
      updates[field] = changes[field] ?? null;
    }
  }

  if (Object.keys(updates).length > 0) {
    updates.updatedAt = new Date().toISOString();
    await updateDoc(userRef(uid), updates);
  }

  return getUserProfile(uid);
}

export async function updateUserThemeMode(uid, themeMode) {
  const normalized = themeMode === 'dark' ? 'dark' : 'light';
  await updateDoc(userRef(uid), {
    themeMode: normalized,
    updatedAt: new Date().toISOString(),
  });
}
