import { useEffect, useState } from 'react';
import { subscribeDestinations } from '../services/firestore/destinations';

// Catalogue Firestore uniquement : aucune donnée locale de secours.
export function useCatalog() {
  const [destinations, setDestinations] = useState([]);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    let unsubscribe = () => {};

    try {
      unsubscribe = subscribeDestinations(
        (items) => {
          setDestinations(items);
          setStatus('ready');
        },
        (error) => {
          console.warn('Catalogue Firestore impossible', error);
          setDestinations([]);
          setStatus('error');
        }
      );
    } catch (error) {
      console.warn('Abonnement au catalogue impossible', error);
      Promise.resolve().then(() => {
        setDestinations([]);
        setStatus('error');
      });
    }

    return () => unsubscribe();
  }, []);

  return { destinations, status };
}
