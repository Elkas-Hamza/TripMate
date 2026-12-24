import * as SQLite from 'expo-sqlite';
import { migrateDatabase } from './schema';

export const DATABASE_NAME = 'tripmate.db';

let databasePromise = null;

async function openDatabase() {
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
  await db.execAsync('PRAGMA foreign_keys = ON;');
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await migrateDatabase(db);
  return db;
}

/**
 * Retourne l'unique connexion SQLite de l'application (ouverte et migrée).
 * Les erreurs d'ouverture ne sont pas mises en cache : un nouvel appel réessaie.
 */
export function getDatabase() {
  if (!databasePromise) {
    databasePromise = openDatabase().catch((error) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}

export async function closeDatabase() {
  if (!databasePromise) return;
  const db = await databasePromise.catch(() => null);
  databasePromise = null;
  if (db) {
    await db.closeAsync();
  }
}
