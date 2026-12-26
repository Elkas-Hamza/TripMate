import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { getFirebaseDb } from '../firebase';

function tripsCollection(uid) {
  return collection(getFirebaseDb(), 'users', uid, 'trips');
}

export function subscribeTrips(uid, onData, onError) {
  const tripsQuery = query(tripsCollection(uid), orderBy('createdAt', 'desc'));

  return onSnapshot(
    tripsQuery,
    (snapshot) => {
      onData(snapshot.docs.map((tripDocument) => ({ ...tripDocument.data(), id: tripDocument.id })));
    },
    onError
  );
}

export async function createTrip(uid, data) {
  const tripDocument = doc(tripsCollection(uid));
  const trip = {
    ...data,
    id: tripDocument.id,
    createdAt: new Date().toISOString(),
  };

  await setDoc(tripDocument, trip);
  return trip;
}

export async function updateTrip(uid, tripId, data) {
  const tripDocument = doc(tripsCollection(uid), tripId);
  const changes = {
    ...data,
    updatedAt: new Date().toISOString(),
  };

  await updateDoc(tripDocument, changes);
  return { ...changes, id: tripId };
}

export async function deleteTrip(uid, tripId) {
  await deleteDoc(doc(tripsCollection(uid), tripId));
}
