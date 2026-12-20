import React, { createContext, useContext, useState, useEffect } from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY_ITEMS = '@tripmate_itinerary_v2';
const STORAGE_KEY_DAYS = '@tripmate_itinerary_days_v2';
const STORAGE_KEY_START_DATE = '@tripmate_itinerary_start_date_v2';
const STORAGE_KEY_EXPENSES = '@tripmate_budget_expenses_v2';
const STORAGE_KEY_LIMIT = '@tripmate_budget_limit_v2';

// Correspondance entre les types d'activités et les catégories du Budget
const TYPE_TO_BUDGET_CATEGORY = {
  visit: 'Activités',
  food: 'Nourriture',
  transport: 'Transport',
  hotel: 'Hôtel',
  leisure: 'Activités',
};

const TripPlanningContext = createContext();

export function TripPlanningProvider({ children }) {
  const [days, setDays] = useState([1, 2, 3]);
  const [startDate, setStartDate] = useState(new Date());
  const [activities, setActivities] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [budgetLimit, setBudgetLimit] = useState('5000');
  const [isLoaded, setIsLoaded] = useState(false);

  // Chargement initial depuis AsyncStorage
  useEffect(() => {
    const loadAll = async () => {
      try {
        const [savedItems, savedDays, savedStartDate, savedExpenses, savedLimit] =
          await Promise.all([
            AsyncStorage.getItem(STORAGE_KEY_ITEMS),
            AsyncStorage.getItem(STORAGE_KEY_DAYS),
            AsyncStorage.getItem(STORAGE_KEY_START_DATE),
            AsyncStorage.getItem(STORAGE_KEY_EXPENSES),
            AsyncStorage.getItem(STORAGE_KEY_LIMIT),
          ]);

        if (savedItems) setActivities(JSON.parse(savedItems));
        if (savedDays) {
          const parsedDays = JSON.parse(savedDays);
          if (Array.isArray(parsedDays) && parsedDays.length > 0) setDays(parsedDays);
        }
        if (savedStartDate) {
          const d = new Date(savedStartDate);
          if (!isNaN(d.getTime())) setStartDate(d);
        }
        if (savedExpenses) setExpenses(JSON.parse(savedExpenses));
        if (savedLimit) setBudgetLimit(savedLimit);
      } catch (e) {
        Alert.alert('Erreur', 'Impossible de charger les données du voyage.');
      } finally {
        setIsLoaded(true);
      }
    };
    loadAll();
  }, []);

  // Sauvegarde automatique après chargement initial
  useEffect(() => {
    if (!isLoaded) return;
    AsyncStorage.setItem(STORAGE_KEY_ITEMS, JSON.stringify(activities)).catch(() => {});
  }, [activities, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    AsyncStorage.setItem(STORAGE_KEY_DAYS, JSON.stringify(days)).catch(() => {});
  }, [days, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    AsyncStorage.setItem(STORAGE_KEY_START_DATE, startDate.toISOString()).catch(() => {});
  }, [startDate, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    AsyncStorage.setItem(STORAGE_KEY_EXPENSES, JSON.stringify(expenses)).catch(() => {});
  }, [expenses, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    AsyncStorage.setItem(STORAGE_KEY_LIMIT, budgetLimit).catch(() => {});
  }, [budgetLimit, isLoaded]);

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