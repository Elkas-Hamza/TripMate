import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getFirebaseDb } from '../firebase';

function tripsCollection() {
  return collection(getFirebaseDb(), 'trips');
}

function legacyTripsCollection(uid) {
  return collection(getFirebaseDb(), 'users', uid, 'trips');
}

async function migrateLegacyTrips(uid) {
  const legacySnapshot = await getDocs(legacyTripsCollection(uid));

  for (const legacyDocument of legacySnapshot.docs) {
    const tripId = `legacy_${uid}_${legacyDocument.id}`;
    const rootTripRef = doc(tripsCollection(), tripId);
    const existingRootTrip = await getDoc(rootTripRef);

    if (existingRootTrip.exists()) {
      if (existingRootTrip.data().ownerId !== uid) {
        throw new Error(`Trip ID conflict while migrating legacy trip ${legacyDocument.id}.`);
      }
    } else {
      const legacyData = legacyDocument.data();
      await setDoc(rootTripRef, {
        ...legacyData,
        id: tripId,
        ownerId: uid,
      });
    }

    // Remove the old copy only after the new root document is confirmed to exist.
    const migratedTrip = await getDoc(rootTripRef);
    if (!migratedTrip.exists() || migratedTrip.data().ownerId !== uid) {
      throw new Error(`Could not verify migrated trip ${legacyDocument.id}.`);
    }
    await deleteDoc(legacyDocument.ref);
  }
}

export function subscribeTrips(uid, onData, onError) {
  let cancelled = false;
  let unsubscribe = () => {};

  (async () => {
    try {
      await migrateLegacyTrips(uid);
      if (cancelled) return;

      const ownTripsQuery = query(tripsCollection(), where('ownerId', '==', uid));
      unsubscribe = onSnapshot(
        ownTripsQuery,
        (snapshot) => {
          const trips = snapshot.docs
            .map((tripDocument) => ({ ...tripDocument.data(), id: tripDocument.id }))
            .sort((first, second) =>
              String(second.createdAt || '').localeCompare(String(first.createdAt || ''))
            );
          onData(trips);
        },
        onError
      );
    } catch (error) {
      if (!cancelled) onError(error);
    }
  })();

  return () => {
    cancelled = true;
    unsubscribe();
  };
}

export async function createTrip(uid, data) {
  const tripDocument = doc(tripsCollection());
  const trip = {
    ...data,
    id: tripDocument.id,
    ownerId: uid,
    createdAt: new Date().toISOString(),
  };

  await setDoc(tripDocument, trip);
  return trip;
}

export async function updateTrip(uid, tripId, data) {
  const tripDocument = doc(tripsCollection(), tripId);
  const changes = {
    ...data,
    updatedAt: new Date().toISOString(),
  };

  // ownerId is never accepted from editable form data.
  delete changes.ownerId;
  await updateDoc(tripDocument, changes);
  return { ...changes, id: tripId, ownerId: uid };
}

export async function deleteTrip(uid, tripId) {
  await deleteDoc(doc(tripsCollection(), tripId));
}
