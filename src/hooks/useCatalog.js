import { useEffect, useState } from 'react';
import { subscribeDestinations } from '../services/firestore/destinations';
import seedDestinations from '../data/destinations.json';

// Catalogue Firestore en direct, avec les données locales si la lecture échoue.
export function useCatalog() {
  const [destinations, setDestinations] = useState(seedDestinations);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    let unsubscribe = () => {};

    try {
      unsubscribe = subscribeDestinations(
        (items) => {
          if (items.length > 0) setDestinations(items);
          setStatus('ready');
        },
        (error) => {
          console.warn('Catalogue Firestore impossible', error);
          setStatus('fallback');
        }
      );
    } catch (error) {
      console.warn('Abonnement au catalogue impossible', error);
      Promise.resolve().then(() => setStatus('fallback'));
    }

    return () => unsubscribe();
  }, []);

  return { destinations, status };
}
