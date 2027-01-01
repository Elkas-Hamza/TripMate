import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from './AuthContext';
import {
  createTrip,
  deleteTrip,
  subscribeTrips,
  updateTrip,
} from '../services/firestore/trips';
import { attachPlacePhotos } from '../services/placePhotoApi';
import {
  buildDaysFromDuration,
  buildDefaultDayZones,
  buildSyncedExpenseFromActivity,
  computeEndDateFromDays,
  DEFAULT_BUDGET_LIMIT,
  durationInDays,
  getTripDays,
  normalizeTrip,
  parseTripDate,
  syncExpensesWithActivities,
  toDateString,
} from '../utils/tripPlanning';

const TripPlanningContext = createContext();

function toNullableCoordinate(value) {
  if (value === null || value === undefined || value === '') return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

export function TripPlanningProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  return (
    <TripPlanningProviderInner key={userId ?? 'guest'} userId={userId}>
      {children}
    </TripPlanningProviderInner>
  );
}

function TripPlanningProviderInner({ userId, children }) {
  const [trips, setTrips] = useState([]);
  const [tripsLoading, setTripsLoading] = useState(Boolean(userId));
  const [tripsError, setTripsError] = useState(null);
  const [selectedTripId, setSelectedTripId] = useState(null);
  const [retryKey, setRetryKey] = useState(0);

  const tripsRef = useRef([]);
  const budgetTimersRef = useRef(new Map());

  useEffect(() => {
    tripsRef.current = trips;
  }, [trips]);

  useEffect(() => {
    const timers = budgetTimersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  // Abonnement temps réel aux voyages de l'utilisateur (source unique pour Voyages, Itinéraire, Budget)
  useEffect(() => {
    if (!userId) return undefined;

    let active = true;
    const unsubscribe = subscribeTrips(
      userId,
      (items) => {
        if (!active) return;
        const normalized = items.map(normalizeTrip);
        setTrips(normalized);
        setTripsError(null);
        setTripsLoading(false);
        setSelectedTripId((currentId) => {
          if (currentId && normalized.some((t) => t.id === currentId)) {
            return currentId;
          }
          return normalized[0]?.id ?? null;
        });
      },
      (error) => {
        if (!active) return;
        console.warn('Chargement des voyages Firestore impossible', error);
        setTripsError(error);
        setTripsLoading(false);
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [userId, retryKey]);

  const reloadTrips = useCallback(() => {
    if (!userId) return;
    setTripsLoading(true);
    setTripsError(null);
    setRetryKey((current) => current + 1);
  }, [userId]);

  const selectedTrip = useMemo(() => {
    if (trips.length === 0) return null;
    if (selectedTripId) {
      const match = trips.find((t) => t.id === selectedTripId);
      if (match) return match;
    }
    return trips[0];
  }, [trips, selectedTripId]);

  const getTripById = useCallback(
    (tripId) => {
      const id = tripId || selectedTrip?.id;
      if (!id) return null;
      return tripsRef.current.find((t) => t.id === id) || null;
    },
    [selectedTrip?.id]
  );

  // Applique une mutation sur un voyage en local + persistance Firestore
  const mutateTrip = useCallback(
    (targetTripId, updater) => {
      const tripId = targetTripId || selectedTrip?.id;
      if (!userId || !tripId) return;

      const currentTrip = tripsRef.current.find((t) => t.id === tripId);
      if (!currentTrip) return;

      const patch = updater(currentTrip);
      if (!patch || Object.keys(patch).length === 0) return;

      setTrips((prev) =>
        prev.map((trip) =>
          trip.id === tripId ? normalizeTrip({ ...trip, ...patch }) : trip
        )
      );

      updateTrip(userId, tripId, patch).catch((saveError) => {
        console.warn('Synchronisation Firestore du voyage impossible', saveError);
      });
    },
    [selectedTrip?.id, userId]
  );

  // --- CRUD Voyages (synchronisé avec itinéraire + budget) ---
  const createTripWithPlanning = useCallback(
    async (tripData) => {
      if (!userId) {
        throw new Error('Vous devez être connecté pour créer un voyage.');
      }

      const safeActivities = Array.isArray(tripData.activities) ? tripData.activities : [];
      const dur =
        Number(tripData.duration) ||
        durationInDays(tripData.startDate, tripData.endDate) ||
        1;
      const days =
        Array.isArray(tripData.days) && tripData.days.length > 0
          ? tripData.days
          : buildDaysFromDuration(dur, [], safeActivities);
      const startDateObj = parseTripDate(tripData.startDate) || new Date();
      const expenses = syncExpensesWithActivities(
        safeActivities,
        Array.isArray(tripData.expenses) ? tripData.expenses : [],
        startDateObj
      );
      const budgetLimitStr =
        tripData.budgetLimit !== undefined && tripData.budgetLimit !== null
          ? String(tripData.budgetLimit).trim()
          : DEFAULT_BUDGET_LIMIT;
      const dayZones = buildDefaultDayZones(
        tripData.destinations || [],
        days,
        tripData.dayZones || {}
      );

      // Récupère une photo pour chaque destination puis la stocke dans le voyage Firestore.
      const destinations = await attachPlacePhotos(tripData.destinations || []);

      const payload = {
        ...tripData,
        destinations,
        duration: days.length,
        days,
        dayZones,
        activities: safeActivities,
        expenses,
        budgetLimit: budgetLimitStr,
      };

      const created = await createTrip(userId, payload);
      const normalized = normalizeTrip(created);

      setTrips((prev) => [
        normalized,
        ...prev.filter((item) => item.id !== normalized.id),
      ]);
      setSelectedTripId(normalized.id);
      return normalized;
    },
    [userId]
  );

  const updateTripWithPlanning = useCallback(
    async (tripId, tripData) => {
      if (!userId || !tripId) {
        throw new Error('Impossible de modifier ce voyage.');
      }

      const existingTrip = tripsRef.current.find((t) => t.id === tripId);
      const safeActivities = Array.isArray(tripData.activities)
        ? tripData.activities
        : existingTrip?.activities || [];
      const dur =
        Number(tripData.duration) ||
        durationInDays(tripData.startDate, tripData.endDate) ||
        1;
      const days =
        Array.isArray(tripData.days) && tripData.days.length > 0
          ? tripData.days
          : buildDaysFromDuration(dur, existingTrip?.days, safeActivities);
      const startDateObj =
        parseTripDate(tripData.startDate || existingTrip?.startDate) || new Date();
      const baseExpenses = Array.isArray(tripData.expenses)
        ? tripData.expenses
        : existingTrip?.expenses || [];
      const expenses = syncExpensesWithActivities(
        safeActivities,
        baseExpenses,
        startDateObj
      );
      const budgetLimitStr =
        tripData.budgetLimit !== undefined && tripData.budgetLimit !== null
          ? String(tripData.budgetLimit).trim()
          : existingTrip?.budgetLimit ?? '';
      const dayZones = buildDefaultDayZones(
        tripData.destinations || existingTrip?.destinations || [],
        days,
        tripData.dayZones || existingTrip?.dayZones || {}
      );

      const payload = {
        ...tripData,
        duration: days.length,
        days,
        dayZones,
        activities: safeActivities,
        expenses,
        budgetLimit: budgetLimitStr,
      };

      const updated = await updateTrip(userId, tripId, payload);
      const merged = normalizeTrip({ ...(existingTrip || {}), ...updated });

      setTrips((prev) =>
        prev.map((item) => (item.id === tripId ? merged : item))
      );
      setSelectedTripId(tripId);
      return merged;
    },
    [userId]
  );

  const deleteTripById = useCallback(
    async (tripId) => {
      if (!userId || !tripId) return;
      const existingTimer = budgetTimersRef.current.get(tripId);
      if (existingTimer) {
        clearTimeout(existingTimer);
        budgetTimersRef.current.delete(tripId);
      }
      await deleteTrip(userId, tripId);
      setTrips((prev) => prev.filter((item) => item.id !== tripId));
    },
    [userId]
  );

  // --- Actions Itinéraire (synchronisées avec le voyage et le budget) ---
  const addActivity = useCallback(
    (activityData, targetTripId) => {
      mutateTrip(targetTripId, (trip) => {
        const newActivity = {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          day: activityData.day || 1,
          time: activityData.time || '09:00 AM',
          title: activityData.title || '',
          location: activityData.location || '',
          latitude: toNullableCoordinate(activityData.latitude),
          longitude: toNullableCoordinate(activityData.longitude),
          cost:
            Number.isFinite(Number(activityData.cost)) && Number(activityData.cost) > 0
              ? Number(activityData.cost)
              : null,
          notes: activityData.notes || '',
          type: activityData.type || 'visit',
          completed: false,
        };

        const nextActivities = [...(trip.activities || []), newActivity];
        const nextDays = getTripDays({ ...trip, activities: nextActivities });
        const startDateObj = parseTripDate(trip.startDate) || new Date();
        const syncedExpense = buildSyncedExpenseFromActivity(newActivity, startDateObj);
        const nextExpenses = syncedExpense
          ? [syncedExpense, ...(trip.expenses || [])]
          : trip.expenses || [];

        return {
          days: nextDays,
          activities: nextActivities,
          expenses: nextExpenses,
        };
      });
    },
    [mutateTrip]
  );

  const updateActivity = useCallback(
    (activityId, updatedFields, targetTripId) => {
      mutateTrip(targetTripId, (trip) => {
        let updatedItem = null;
        const nextActivities = (trip.activities || []).map((item) => {
          if (item.id !== activityId) return item;
          updatedItem = {
            ...item,
            ...updatedFields,
            latitude:
              updatedFields.latitude !== undefined
                ? toNullableCoordinate(updatedFields.latitude)
                : toNullableCoordinate(item.latitude),
            longitude:
              updatedFields.longitude !== undefined
                ? toNullableCoordinate(updatedFields.longitude)
                : toNullableCoordinate(item.longitude),
            cost:
              updatedFields.cost !== undefined
                ? Number.isFinite(Number(updatedFields.cost)) && Number(updatedFields.cost) > 0
                  ? Number(updatedFields.cost)
                  : null
                : item.cost ?? null,
          };
          return updatedItem;
        });

        if (!updatedItem) return null;

        const startDateObj = parseTripDate(trip.startDate) || new Date();
        const nextExpenses = syncExpensesWithActivities(
          nextActivities,
          trip.expenses || [],
          startDateObj
        );

        return {
          activities: nextActivities,
          expenses: nextExpenses,
        };
      });
    },
    [mutateTrip]
  );

  const deleteActivity = useCallback(
    (activityId, targetTripId) => {
      mutateTrip(targetTripId, (trip) => {
        const nextActivities = (trip.activities || []).filter(
          (item) => item.id !== activityId
        );
        const nextExpenses = (trip.expenses || []).filter(
          (e) => e.activityId !== activityId
        );
        return {
          activities: nextActivities,
          expenses: nextExpenses,
        };
      });
    },
    [mutateTrip]
  );

  const toggleActivityCompleted = useCallback(
    (activityId, targetTripId) => {
      mutateTrip(targetTripId, (trip) => ({
        activities: (trip.activities || []).map((item) =>
          item.id === activityId ? { ...item, completed: !item.completed } : item
        ),
      }));
    },
    [mutateTrip]
  );

  const addDay = useCallback(
    (targetTripId) => {
      let createdDay = 1;
      mutateTrip(targetTripId, (trip) => {
        const currentDays = getTripDays(trip);
        const nextDay = currentDays.length > 0 ? Math.max(...currentDays) + 1 : 1;
        createdDay = nextDay;
        const nextDays = [...currentDays, nextDay];
        const nextEndDate = computeEndDateFromDays(trip.startDate, nextDays.length);
        const patch = {
          days: nextDays,
          duration: nextDays.length,
        };
        if (nextEndDate) {
          patch.endDate = toDateString(nextEndDate);
        }
        return patch;
      });
      return createdDay;
    },
    [mutateTrip]
  );

  const deleteDayAndActivities = useCallback(
    (dayToDelete, targetTripId) => {
      mutateTrip(targetTripId, (trip) => {
        const currentDays = getTripDays(trip);
        if (currentDays.length <= 1) return null;

        const nextDays = currentDays.filter((d) => d !== dayToDelete);
        const removedActivityIds = (trip.activities || [])
          .filter((a) => a.day === dayToDelete)
          .map((a) => a.id);

        const nextActivities = (trip.activities || []).filter(
          (a) => a.day !== dayToDelete
        );
        const nextExpenses = (trip.expenses || []).filter(
          (e) => !e.activityId || !removedActivityIds.includes(e.activityId)
        );
        const nextEndDate = computeEndDateFromDays(trip.startDate, nextDays.length);
        const nextDayZones = { ...(trip.dayZones || {}) };
        delete nextDayZones[String(dayToDelete)];

        const patch = {
          days: nextDays,
          duration: nextDays.length,
          dayZones: nextDayZones,
          activities: nextActivities,
          expenses: nextExpenses,
        };
        if (nextEndDate) {
          patch.endDate = toDateString(nextEndDate);
        }
        return patch;
      });
    },
    [mutateTrip]
  );

  const setTripStartDate = useCallback(
    (newDate, targetTripId) => {
      const parsedStart = parseTripDate(newDate);
      if (!parsedStart) return;

      mutateTrip(targetTripId, (trip) => {
        const currentDays = getTripDays(trip);
        const nextEnd = computeEndDateFromDays(parsedStart, currentDays.length);
        const nextExpenses = syncExpensesWithActivities(
          trip.activities || [],
          trip.expenses || [],
          parsedStart
        );
        return {
          startDate: toDateString(parsedStart),
          endDate: nextEnd ? toDateString(nextEnd) : trip.endDate || toDateString(parsedStart),
          duration: currentDays.length,
          expenses: nextExpenses,
        };
      });
    },
    [mutateTrip]
  );

  const setDayZone = useCallback(
    (dayNumber, zoneName, targetTripId) => {
      mutateTrip(targetTripId, (trip) => {
        const nextDayZones = { ...(trip.dayZones || {}) };
        const cleanZone = String(zoneName || '').trim();
        if (cleanZone) {
          nextDayZones[String(dayNumber)] = cleanZone;
        } else {
          delete nextDayZones[String(dayNumber)];
        }
        return { dayZones: nextDayZones };
      });
    },
    [mutateTrip]
  );

  // --- Actions Budget (par voyage, synchronisées avec l'itinéraire) ---
  const setBudgetLimit = useCallback(
    (value, targetTripId) => {
      const tripId = targetTripId || selectedTrip?.id;
      if (!userId || !tripId) return;

      const cleanValue = String(value ?? '');
      setTrips((prev) =>
        prev.map((trip) =>
          trip.id === tripId ? { ...trip, budgetLimit: cleanValue } : trip
        )
      );

      const existingTimer = budgetTimersRef.current.get(tripId);
      if (existingTimer) clearTimeout(existingTimer);

      const timer = setTimeout(() => {
        budgetTimersRef.current.delete(tripId);
        updateTrip(userId, tripId, { budgetLimit: cleanValue }).catch((saveError) => {
          console.warn('Sauvegarde du budget Firestore impossible', saveError);
        });
      }, 350);

      budgetTimersRef.current.set(tripId, timer);
    },
    [selectedTrip?.id, userId]
  );

  const addExpense = useCallback(
    (expenseData, targetTripId) => {
      mutateTrip(targetTripId, (trip) => {
        const newExpense = {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          label: expenseData.label || '',
          amount: Number(expenseData.amount) || 0,
          category: expenseData.category || 'Autre',
          date: expenseData.date || new Date().toLocaleDateString('fr-FR'),
          fromItinerary: false,
        };
        return {
          expenses: [newExpense, ...(trip.expenses || [])],
        };
      });
    },
    [mutateTrip]
  );

  const updateExpense = useCallback(
    (expenseId, updatedFields, targetTripId) => {
      mutateTrip(targetTripId, (trip) => {
        let linkedActivityId = null;
        const nextExpenses = (trip.expenses || []).map((item) => {
          if (item.id !== expenseId) return item;
          if (item.activityId) linkedActivityId = item.activityId;
          return { ...item, ...updatedFields };
        });

        const patch = { expenses: nextExpenses };

        // Synchronisation retour Budget -> Itinéraire si dépense liée à une activité
        if (linkedActivityId) {
          patch.activities = (trip.activities || []).map((act) => {
            if (act.id !== linkedActivityId) return act;
            return {
              ...act,
              title: updatedFields.label !== undefined ? updatedFields.label : act.title,
              cost:
                updatedFields.amount !== undefined
                  ? Number(updatedFields.amount)
                  : act.cost,
            };
          });
        }

        return patch;
      });
    },
    [mutateTrip]
  );

  const deleteExpense = useCallback(
    (expenseId, targetTripId) => {
      mutateTrip(targetTripId, (trip) => {
        const target = (trip.expenses || []).find((item) => item.id === expenseId);
        const nextExpenses = (trip.expenses || []).filter(
          (item) => item.id !== expenseId
        );

        const patch = { expenses: nextExpenses };

        // Si la dépense venait d'une activité de l'itinéraire, on retire son coût estimé
        if (target?.activityId) {
          patch.activities = (trip.activities || []).map((act) =>
            act.id === target.activityId ? { ...act, cost: null } : act
          );
        }

        return patch;
      });
    },
    [mutateTrip]
  );

  // Valeurs dérivées pour le voyage sélectionné
  const days = useMemo(() => getTripDays(selectedTrip), [selectedTrip]);
  const startDate = useMemo(
    () => parseTripDate(selectedTrip?.startDate) || new Date(),
    [selectedTrip?.startDate]
  );
  const activities = useMemo(
    () => selectedTrip?.activities || [],
    [selectedTrip?.activities]
  );
  const expenses = useMemo(
    () => selectedTrip?.expenses || [],
    [selectedTrip?.expenses]
  );
  const budgetLimit = selectedTrip?.budgetLimit ?? '';

  const value = useMemo(
    () => ({
      trips,
      tripsLoading,
      tripsError,
      reloadTrips,
      selectedTripId: selectedTrip?.id ?? null,
      selectedTrip,
      setSelectedTripId,
      getTripById,
      createTripWithPlanning,
      updateTripWithPlanning,
      deleteTripById,
      // Données du voyage sélectionné
      days,
      startDate,
      setStartDate: setTripStartDate,
      activities,
      addActivity,
      updateActivity,
      deleteActivity,
      toggleActivityCompleted,
      addDay,
      deleteDayAndActivities,
      setDayZone,
      expenses,
      budgetLimit,
      setBudgetLimit,
      addExpense,
      updateExpense,
      deleteExpense,
    }),
    [
      trips,
      tripsLoading,
      tripsError,
      reloadTrips,
      selectedTrip,
      getTripById,
      createTripWithPlanning,
      updateTripWithPlanning,
      deleteTripById,
      days,
      startDate,
      setTripStartDate,
      activities,
      addActivity,
      updateActivity,
      deleteActivity,
      toggleActivityCompleted,
      addDay,
      deleteDayAndActivities,
      setDayZone,
      expenses,
      budgetLimit,
      setBudgetLimit,
      addExpense,
      updateExpense,
      deleteExpense,
    ]
  );

  return (
    <TripPlanningContext.Provider value={value}>
      {children}
    </TripPlanningContext.Provider>
  );
}

export const useTripPlanning = () => useContext(TripPlanningContext);
