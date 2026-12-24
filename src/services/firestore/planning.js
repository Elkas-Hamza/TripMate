import { doc, getDoc, setDoc } from 'firebase/firestore';
import { getFirebaseDb } from '../firebase';

export function planningRef(uid) {
  return doc(getFirebaseDb(), 'users', uid, 'planning', 'current');
}

export async function getPlanning(uid) {
  const snapshot = await getDoc(planningRef(uid));
  return snapshot.exists() ? snapshot.data() : null;
}

export async function savePlanning(uid, data) {
  await setDoc(
    planningRef(uid),
    {
      ...data,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}
