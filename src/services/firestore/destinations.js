import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { getFirebaseDb } from '../firebase';

// Une image Firestore peut être stockée en texte ou sous forme d'objet ({ uri }, { url }...).
function normalizeDestinationImage(data) {
  const candidates = [data?.image, data?.imageUrl, data?.photoUrl, data?.coverImage];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return { uri: candidate.trim() };
    }
    if (candidate && typeof candidate === 'object') {
      const uri = candidate.uri || candidate.url || candidate.src;
      if (typeof uri === 'string' && uri.trim()) {
        return { uri: uri.trim() };
      }
    }
  }
  return null;
}

export function subscribeDestinations(onData, onError) {
  const destinationsQuery = query(
    collection(getFirebaseDb(), 'destinations'),
    orderBy('name', 'asc')
  );

  return onSnapshot(
    destinationsQuery,
    (snapshot) => {
      onData(
        snapshot.docs.map((destinationDocument) => {
          const data = destinationDocument.data();
          return {
            ...data,
            image: normalizeDestinationImage(data),
            id: destinationDocument.id,
          };
        })
      );
    },
    onError
  );
}
