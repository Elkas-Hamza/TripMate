/**
 * Schéma SQLite de TripMate.
 *
 * Chaque entrée de MIGRATIONS est appliquée une seule fois, dans l'ordre de
 * `version`, et la version courante est stockée dans `PRAGMA user_version`.
 * Pour faire évoluer le schéma : ajouter une entrée avec la version suivante,
 * ne jamais modifier une migration déjà livrée.
 */
export const MIGRATIONS = [
  {
    version: 1,
    name: 'create_users',
    sql: `
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL COLLATE NOCASE UNIQUE,
        password_hash TEXT NOT NULL,
        profile_picture TEXT,
        phone_number TEXT,
        bio TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    `,
  },
];

export const LATEST_SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

export async function migrateDatabase(db) {
  const row = await db.getFirstAsync('PRAGMA user_version');
  let currentVersion = row?.user_version ?? 0;

  for (const migration of MIGRATIONS) {
    if (migration.version <= currentVersion) {
      continue;
    }

    await db.withTransactionAsync(async () => {
      await db.execAsync(migration.sql);
      await db.execAsync(`PRAGMA user_version = ${migration.version}`);
    });

    currentVersion = migration.version;
  }

  return currentVersion;
}
