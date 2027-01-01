import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getFirebaseDb } from '../firebase';
import { isTripPastDue, tripsOverlapInTime } from '../../utils/trips';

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

export function subscribePublicTrips(onData, onError) {
  const publicTripsQuery = query(tripsCollection(), where('isPublic', '==', true));
  return onSnapshot(
    publicTripsQuery,
    (snapshot) => {
      const trips = snapshot.docs
        .map((tripDocument) => ({ ...tripDocument.data(), id: tripDocument.id }))
        .sort((first, second) =>
          String(first.startDate || '').localeCompare(String(second.startDate || ''))
        );
      onData(trips);
    },
    onError
  );
}

// Ajuste le nombre d'inscrits d'un voyage sans jamais descendre sous 0.
async function adjustEnrolledCount(tripId, delta) {
  const db = getFirebaseDb();
  try {
    await runTransaction(db, async (transaction) => {
      const tripRef = doc(tripsCollection(), tripId);
      const tripSnapshot = await transaction.get(tripRef);
      if (!tripSnapshot.exists()) return;
      const current = Math.max(0, Number(tripSnapshot.data().enrolledCount) || 0);
      const next = Math.max(0, current + delta);
      if (next === current) return;
      transaction.update(tripRef, { enrolledCount: next });
    });
  } catch (error) {
    console.warn('Compteur d’inscrits non mis à jour', error);
  }
}

export async function decrementEnrolledCount(tripId) {
  return adjustEnrolledCount(tripId, -1);
}

const pendingAutoCancels = new Set();

async function autoCancelExpiredEnrollments(uid, enrollments) {
  await Promise.all(
    enrollments.map(async (enrollment) => {
      const key = `${uid}/${enrollment.id}`;
      if (pendingAutoCancels.has(key)) return;
      pendingAutoCancels.add(key);
      try {
        const tripSnapshot = await getDoc(doc(tripsCollection(), enrollment.id));
        if (tripSnapshot.exists() && !isTripPastDue(tripSnapshot.data())) return;
        await deleteDoc(enrollment.ref);
        if (tripSnapshot.exists()) {
          await decrementEnrolledCount(enrollment.id);
        }
      } catch (error) {
        console.warn('Annulation automatique de l’inscription impossible', error);
      } finally {
        pendingAutoCancels.delete(key);
      }
    })
  );
}

export function subscribeUserEnrollments(uid, onData, onError) {
  return onSnapshot(
    collection(getFirebaseDb(), 'users', uid, 'enrolledTrips'),
    (snapshot) => {
      onData(snapshot.docs.map((enrollment) => enrollment.id));
      autoCancelExpiredEnrollments(uid, snapshot.docs);
    },
    onError
  );
}

export async function leaveTrip(uid, tripId) {
  const db = getFirebaseDb();
  const enrollmentRef = doc(db, 'users', uid, 'enrolledTrips', tripId);
  const enrollmentSnapshot = await getDoc(enrollmentRef);
  await deleteDoc(enrollmentRef);
  if (enrollmentSnapshot.exists()) {
    await decrementEnrolledCount(tripId);
  }
}

export async function enrollInTrip(uid, tripId) {
  const db = getFirebaseDb();
  const tripRef = doc(tripsCollection(), tripId);
  const enrollmentRef = doc(db, 'users', uid, 'enrolledTrips', tripId);

  const enrollmentsSnapshot = await getDocs(
    collection(db, 'users', uid, 'enrolledTrips')
  );
  const otherTripIds = enrollmentsSnapshot.docs
    .map((enrollment) => enrollment.id)
    .filter((enrolledTripId) => enrolledTripId !== tripId);
  const otherTrips = (
    await Promise.all(
      otherTripIds.map((enrolledTripId) =>
        getDoc(doc(tripsCollection(), enrolledTripId)).catch(() => null)
      )
    )
  )
    .filter((snapshot) => snapshot?.exists())
    .map((snapshot) => ({ ...snapshot.data(), id: snapshot.id }));

  const joined = await runTransaction(db, async (transaction) => {
    const tripSnapshot = await transaction.get(tripRef);
    if (!tripSnapshot.exists() || tripSnapshot.data().isPublic !== true) {
      throw new Error('Ce voyage n’est plus disponible dans Explorer.');
    }
    if (tripSnapshot.data().ownerId === uid) {
      throw new Error('Vous ne pouvez pas rejoindre votre propre voyage.');
    }
    if (isTripPastDue(tripSnapshot.data())) {
      throw new Error('Ce voyage est terminé.');
    }

    const enrollmentSnapshot = await transaction.get(enrollmentRef);
    if (enrollmentSnapshot.exists()) return false;

    const conflictingTrip = otherTrips.find((enrolledTrip) =>
      tripsOverlapInTime(tripSnapshot.data(), enrolledTrip)
    );
    if (conflictingTrip) {
      const error = new Error(
        `Vous êtes déjà inscrit à « ${
          conflictingTrip.title || 'un voyage'
        } » sur ces mêmes dates.`
      );
      error.code = 'TRIP_DATE_OVERLAP';
      error.conflictingTrip = conflictingTrip;
      throw error;
    }

    transaction.set(enrollmentRef, {
      tripId,
      joinedAt: new Date().toISOString(),
    });
    return true;
  });

  // Met à jour le compteur public d'inscrits (les règles Firestore autorisent
  // uniquement ce champ à être modifié par un voyageur non propriétaire).
  if (joined) {
    await adjustEnrolledCount(tripId, 1);
  }

  return joined;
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
