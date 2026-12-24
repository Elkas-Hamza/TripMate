/**
 * Accès à la table `users`.
 *
 * Colonnes SQL en snake_case, objets JS en camelCase. Le hash du mot de passe
 * n'est jamais renvoyé en dehors de `findUserCredentialsByEmail`.
 */
import { getDatabase } from './index';

const USER_COLUMNS =
  'id, full_name, email, profile_picture, phone_number, bio, created_at, updated_at';

const UPDATABLE_COLUMNS = {
  fullName: 'full_name',
  email: 'email',
  profilePicture: 'profile_picture',
  phoneNumber: 'phone_number',
  bio: 'bio',
};

export function rowToUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    profilePicture: row.profile_picture ?? null,
    phoneNumber: row.phone_number ?? null,
    bio: row.bio ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export async function findUserById(db, id) {
  const row = await db.getFirstAsync(
    `SELECT ${USER_COLUMNS} FROM users WHERE id = ?`,
    id
  );
  return rowToUser(row);
}

export async function findUserByEmail(db, email) {
  const row = await db.getFirstAsync(
    `SELECT ${USER_COLUMNS} FROM users WHERE email = ?`,
    normalizeEmail(email)
  );
  return rowToUser(row);
}

/**
 * Usage interne à l'authentification : renvoie aussi `passwordHash`.
 */
export async function findUserCredentialsByEmail(db, email) {
  const row = await db.getFirstAsync(
    `SELECT ${USER_COLUMNS}, password_hash FROM users WHERE email = ?`,
    normalizeEmail(email)
  );
  if (!row) return null;
  return { ...rowToUser(row), passwordHash: row.password_hash };
}

export async function createUser(db, { fullName, email, passwordHash }) {
  const now = new Date().toISOString();
  const result = await db.runAsync(
    `INSERT INTO users (full_name, email, password_hash, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)`,
    String(fullName).trim(),
    normalizeEmail(email),
    passwordHash,
    now,
    now
  );
  return findUserById(db, result.lastInsertRowId);
}

export async function updateUser(db, id, changes) {
  const sets = [];
  const values = [];

  for (const [key, value] of Object.entries(changes)) {
    const column = UPDATABLE_COLUMNS[key];
    if (!column) continue;
    sets.push(`${column} = ?`);
    if (key === 'email') {
      values.push(normalizeEmail(value));
    } else if (key === 'fullName') {
      values.push(String(value).trim());
    } else {
      values.push(value === undefined ? null : value);
    }
  }

  if (sets.length === 0) {
    return findUserById(db, id);
  }

  sets.push('updated_at = ?');
  values.push(new Date().toISOString(), id);

  await db.runAsync(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, values);
  return findUserById(db, id);
}

export async function deleteUser(db, id) {
  await db.runAsync('DELETE FROM users WHERE id = ?', id);
}

export async function countUsers(db) {
  const row = await db.getFirstAsync('SELECT COUNT(*) AS total FROM users');
  return row?.total ?? 0;
}

export { getDatabase };
