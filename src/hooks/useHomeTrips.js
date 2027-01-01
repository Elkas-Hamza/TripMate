import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  subscribePublicTrips,
  subscribeTrips,
  subscribeUserEnrollments,
} from '../services/firestore/trips';
import { isTripPastDue } from '../utils/trips';

// Voyages de l'utilisateur : ceux qu'il a créés et ceux auxquels il a rejoint.
export function useHomeTrips() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [ownTrips, setOwnTrips] = useState([]);
  const [publicTrips, setPublicTrips] = useState([]);
  const [enrolledIds, setEnrolledIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!userId) return undefined;

    const unsubscribers = [
      subscribeTrips(
        userId,
        (items) => {
          setOwnTrips(items);
          setLoading(false);
        },
        (subscriptionError) => {
          console.warn('Voyages Firestore impossibles', subscriptionError);
          setError(subscriptionError);
          setLoading(false);
        }
      ),
      subscribePublicTrips(
        (items) => setPublicTrips(items),
        (subscriptionError) => console.warn('Voyages publics impossibles', subscriptionError)
      ),
      subscribeUserEnrollments(
        userId,
        (ids) => setEnrolledIds(ids),
        (subscriptionError) => console.warn('Inscriptions impossibles', subscriptionError)
      ),
    ];

    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [userId]);

  const trips = useMemo(() => {
    const joined = publicTrips.filter(
      (trip) =>
        enrolledIds.includes(trip.id) &&
        trip.ownerId !== userId &&
        !isTripPastDue(trip)
    );
    const seen = new Set();
    return [...ownTrips, ...joined].filter((trip) => {
      if (seen.has(trip.id)) return false;
      seen.add(trip.id);
      return true;
    });
  }, [ownTrips, publicTrips, enrolledIds, userId]);

  return { trips, loading: Boolean(userId) && loading, error };
}
