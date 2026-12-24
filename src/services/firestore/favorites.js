import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { getFirebaseDb } from '../firebase';

export const DEFAULT_FAVORITE_IDS = ['kyoto', 'santorin', 'lisbonne', 'reykjavik'];

function favoritesCollection(uid) {
  return collection(getFirebaseDb(), 'users', uid, 'favorites');
}

function favoriteRef(uid, destinationId) {
  return doc(getFirebaseDb(), 'users', uid, 'favorites', destinationId);
}

export function subscribeFavorites(uid, onData, onError) {
  const q = query(favoritesCollection(uid), orderBy('createdAt', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((item) => item.id));
    },
    onError
  );
}

export async function addFavorite(uid, destinationId) {
  await setDoc(favoriteRef(uid, destinationId), {
    destinationId,
    createdAt: new Date().toISOString(),
  });
}

export async function removeFavorite(uid, destinationId) {
  await deleteDoc(favoriteRef(uid, destinationId));
}

export async function seedFavorites(uid, destinationIds) {
  if (!destinationIds.length) return;
  const db = getFirebaseDb();
  const batch = writeBatch(db);
  const baseTime = Date.now();
  destinationIds.forEach((destinationId, index) => {
    batch.set(favoriteRef(uid, destinationId), {
      destinationId,
      createdAt: new Date(baseTime + index).toISOString(),
    });
  });
  await batch.commit();
}
