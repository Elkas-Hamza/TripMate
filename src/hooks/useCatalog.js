import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { subscribeDestinations } from '../services/firestore/destinations';
import { subscribePublicTrips } from '../services/firestore/trips';
import { tripToCatalogItem } from '../utils/trips';

// Catalogue Firestore : collection destinations + voyages publics (collection trips).
// Aucune donnée locale de secours.
export function useCatalog() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [catalog, setCatalog] = useState([]);
  const [catalogStatus, setCatalogStatus] = useState('loading');
  const [publicTrips, setPublicTrips] = useState([]);
  const [tripsStatus, setTripsStatus] = useState('loading');

  useEffect(() => {
    let unsubscribe = () => {};

    try {
      unsubscribe = subscribeDestinations(
        (items) => {
          setCatalog(items);
          setCatalogStatus('ready');
        },
        (error) => {
          console.warn('Catalogue Firestore impossible', error);
          setCatalog([]);
          setCatalogStatus('error');
        }
      );
    } catch (error) {
      console.warn('Abonnement au catalogue impossible', error);
      Promise.resolve().then(() => {
        setCatalog([]);
        setCatalogStatus('error');
      });
    }

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!userId) {
      Promise.resolve().then(() => {
        setPublicTrips([]);
        setTripsStatus('ready');
      });
      return undefined;
    }

    let unsubscribe = () => {};

    try {
      unsubscribe = subscribePublicTrips(
        (trips) => {
          setPublicTrips(trips);
          setTripsStatus('ready');
        },
        (error) => {
          console.warn('Voyages publics Firestore impossibles', error);
          setPublicTrips([]);
          setTripsStatus('error');
        }
      );
    } catch (error) {
      console.warn('Abonnement aux voyages publics impossible', error);
      Promise.resolve().then(() => {
        setPublicTrips([]);
        setTripsStatus('error');
      });
    }

    return () => unsubscribe();
  }, [userId]);

  const destinations = useMemo(() => {
    const seenIds = new Set(catalog.map((item) => item.id));
    const tripItems = publicTrips
      .map(tripToCatalogItem)
      .filter((item) => item && !seenIds.has(item.id));
    return [...catalog, ...tripItems];
  }, [catalog, publicTrips]);

  let status = 'ready';
  if (catalogStatus === 'loading' || tripsStatus === 'loading') {
    status = 'loading';
  } else if (catalogStatus === 'error' && tripsStatus === 'error') {
    status = 'error';
  }

  return { destinations, status };
}
