import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { getFirebaseDb } from '../firebase';

export function subscribeDestinations(onData, onError) {
  const destinationsQuery = query(
    collection(getFirebaseDb(), 'destinations'),
    orderBy('name', 'asc')
  );

  return onSnapshot(
    destinationsQuery,
    (snapshot) => {
      onData(
        snapshot.docs.map((destinationDocument) => ({
          ...destinationDocument.data(),
          id: destinationDocument.id,
        }))
      );
    },
    onError
  );
}
