import React, { createContext, useContext, useState, useEffect } from 'react';
import { Alert } from 'react-native';
import { useAuth } from './AuthContext';
import { getPlanning, savePlanning } from '../services/firestore/planning';

// Correspondance entre les types d'activités et les catégories du Budget
const TYPE_TO_BUDGET_CATEGORY = {
  visit: 'Activités',
  food: 'Nourriture',
  transport: 'Transport',
  hotel: 'Hôtel',
  leisure: 'Activités',
};

const DEFAULT_DAYS = [1, 2, 3];
const DEFAULT_BUDGET_LIMIT = '5000';

const TripPlanningContext = createContext();

function defaultState() {
  return {
    days: [...DEFAULT_DAYS],
    startDate: new Date(),
    activities: [],
    expenses: [],
    budgetLimit: DEFAULT_BUDGET_LIMIT,
  };
}

export function TripPlanningProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  // Remonte le provider interne quand l'utilisateur change pour repartir des valeurs par défaut.
  return (
    <TripPlanningProviderInner key={userId ?? 'guest'} userId={userId}>
      {children}
    </TripPlanningProviderInner>
  );
}

function TripPlanningProviderInner({ userId, children }) {
  const [days, setDays] = useState(DEFAULT_DAYS);
  const [startDate, setStartDate] = useState(new Date());
  const [activities, setActivities] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [budgetLimit, setBudgetLimit] = useState(DEFAULT_BUDGET_LIMIT);
  const [loadedUserId, setLoadedUserId] = useState(null);

  // Chargement initial depuis Firestore à chaque connexion
  useEffect(() => {
    if (!userId) return undefined;
    let active = true;

    (async () => {
      try {
        const saved = await getPlanning(userId);
        if (!active) return;

        if (saved) {
          if (Array.isArray(saved.days) && saved.days.length > 0) {
            setDays(saved.days);
          } else {
            setDays(DEFAULT_DAYS);
          }

          if (saved.startDate) {
            const parsedStartDate = new Date(saved.startDate);
            setStartDate(
              Number.isNaN(parsedStartDate.getTime()) ? new Date() : parsedStartDate
            );
          } else {
            setStartDate(new Date());
          }

          setActivities(Array.isArray(saved.activities) ? saved.activities : []);
          setExpenses(Array.isArray(saved.expenses) ? saved.expenses : []);
          setBudgetLimit(
            typeof saved.budgetLimit === 'string'
              ? saved.budgetLimit
              : String(saved.budgetLimit ?? DEFAULT_BUDGET_LIMIT)
          );
        } else {
          const initial = defaultState();
          setDays(initial.days);
          setStartDate(initial.startDate);
          setActivities(initial.activities);
          setExpenses(initial.expenses);
          setBudgetLimit(initial.budgetLimit);
        }
      } catch (error) {
        console.warn('Chargement des données de voyage Firestore impossible', error);
        if (active) {
          const initial = defaultState();
          setDays(initial.days);
          setStartDate(initial.startDate);
          setActivities(initial.activities);
          setExpenses(initial.expenses);
          setBudgetLimit(initial.budgetLimit);
          Alert.alert('Erreur', 'Impossible de charger les données du voyage.');
        }
      } finally {
        if (active) setLoadedUserId(userId);
      }
    })();

    return () => {
      active = false;
    };
  }, [userId]);

  // Sauvegarde automatique dans Firestore après chargement initial (débounce)
  useEffect(() => {
    if (!userId || loadedUserId !== userId) return undefined;

    const timer = setTimeout(() => {
      savePlanning(userId, {
        days,
        startDate: startDate.toISOString(),
        activities,
        expenses,
        budgetLimit,
      }).catch((saveError) => {
        console.warn('Sauvegarde Firestore des données de voyage impossible', saveError);
      });
    }, 400);

    return () => clearTimeout(timer);
  }, [days, startDate, activities, expenses, budgetLimit, loadedUserId, userId]);

  // Synchroniser une activité vers les dépenses du Budget
  const syncActivityExpense = (activity) => {
    const costValue = parseFloat(activity.cost);
    const budgetCategory = TYPE_TO_BUDGET_CATEGORY[activity.type] || 'Autre';
    const d = new Date(startDate);
    d.setDate(d.getDate() + (activity.day - 1));
    const formattedDate = d.toLocaleDateString('fr-FR');

    setExpenses((prev) => {
      const existingIndex = prev.findIndex((e) => e.activityId === activity.id);

      // Si pas de coût valide (> 0), on supprime la dépense liée si elle existait
      if (isNaN(costValue) || costValue <= 0) {
        return existingIndex !== -1
          ? prev.filter((e) => e.activityId !== activity.id)
          : prev;
      }

      const syncedExpense = {
        id: existingIndex !== -1 ? prev[existingIndex].id : `act_${activity.id}`,
        activityId: activity.id,
        label: activity.title,
        amount: costValue,
        category: budgetCategory,
        date: formattedDate,
        fromItinerary: true,
      };

      if (existingIndex !== -1) {
        const updated = [...prev];
        updated[existingIndex] = syncedExpense;
        return updated;
      }
      return [syncedExpense, ...prev];
    });
  };

  // Actions Itinéraire
  const addActivity = (activityData) => {
    const newActivity = {
      ...activityData,
      id: Date.now().toString(),
      completed: false,
    };
    setActivities((prev) => [...prev, newActivity]);
    syncActivityExpense(newActivity);
  };

  const updateActivity = (id, updatedFields) => {
    setActivities((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const updatedItem = { ...item, ...updatedFields };
          syncActivityExpense(updatedItem);
          return updatedItem;
        }
        return item;
      })
    );
  };

  const deleteActivity = (id) => {
    setActivities((prev) => prev.filter((item) => item.id !== id));
    // Retire aussi la dépense liée dans le Budget
    setExpenses((prev) => prev.filter((e) => e.activityId !== id));
  };

  const toggleActivityCompleted = (id) => {
    setActivities((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      )
    );
  };

  const deleteDayAndActivities = (dayToDelete) => {
    const activityIdsToRemove = activities
      .filter((a) => a.day === dayToDelete)
      .map((a) => a.id);

    setDays((prev) => prev.filter((d) => d !== dayToDelete));
    setActivities((prev) => prev.filter((a) => a.day !== dayToDelete));
    setExpenses((prev) =>
      prev.filter((e) => !e.activityId || !activityIdsToRemove.includes(e.activityId))
    );
  };

  // Actions Budget
  const addExpense = (expenseData) => {
    const newExpense = {
      ...expenseData,
      id: Date.now().toString(),
      date: new Date().toLocaleDateString('fr-FR'),
      fromItinerary: false,
    };
    setExpenses((prev) => [newExpense, ...prev]);
  };

  const updateExpense = (id, updatedFields) => {
    setExpenses((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...updatedFields } : item))
    );
  };

  const deleteExpense = (id) => {
    setExpenses((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <TripPlanningContext.Provider
      value={{
        days,
        setDays,
        startDate,
        setStartDate,
        activities,
        addActivity,
        updateActivity,
        deleteActivity,
        toggleActivityCompleted,
        deleteDayAndActivities,
        expenses,
        budgetLimit,
        setBudgetLimit,
        addExpense,
        updateExpense,
        deleteExpense,
      }}
    >
      {children}
    </TripPlanningContext.Provider>
  );
}

export const useTripPlanning = () => useContext(TripPlanningContext);
