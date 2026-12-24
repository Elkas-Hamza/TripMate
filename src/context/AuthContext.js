import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { getDatabase } from '../database';
import {
  createUser,
  findUserByEmail,
  findUserById,
  findUserCredentialsByEmail,
  updateUser,
} from '../database/users';
import { hashPassword, verifyPassword } from '../services/password';
import {
  clearSessionUserId,
  getSessionUserId,
  setSessionUserId,
} from '../services/sessionStorage';
import {
  validateLogin,
  validateProfile,
  validateSignup,
} from '../utils/validation';

const AuthContext = createContext(null);

export const AUTH_ERRORS = {
  VALIDATION: 'VALIDATION',
  EMAIL_TAKEN: 'EMAIL_TAKEN',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  UNKNOWN: 'UNKNOWN',
};

function authError(code, message, fieldErrors) {
  const error = new Error(message);
  error.code = code;
  error.fieldErrors = fieldErrors || {};
  return error;
}

function isUniqueConstraintError(error) {
  return /UNIQUE constraint failed/i.test(String(error?.message || ''));
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const userId = await getSessionUserId();
        if (!userId) return;
        const db = await getDatabase();
        const storedUser = await findUserById(db, userId);
        if (active) {
          if (storedUser) {
            setUser(storedUser);
          } else {
            await clearSessionUserId();
          }
        }
      } catch (error) {
        console.warn('Restauration de session impossible', error);
      } finally {
        if (active) setInitializing(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const signUp = useCallback(async ({ fullName, email, password, confirmPassword }) => {
    const fieldErrors = validateSignup({ fullName, email, password, confirmPassword });
    if (Object.keys(fieldErrors).length > 0) {
      throw authError(AUTH_ERRORS.VALIDATION, 'Formulaire incomplet.', fieldErrors);
    }

    const db = await getDatabase();
    const existing = await findUserByEmail(db, email);
    if (existing) {
      throw authError(AUTH_ERRORS.EMAIL_TAKEN, 'Email déjà utilisé.', {
        email: 'Un compte existe déjà avec cet email.',
      });
    }

    const passwordHash = await hashPassword(password);
    let created;
    try {
      created = await createUser(db, { fullName, email, passwordHash });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw authError(AUTH_ERRORS.EMAIL_TAKEN, 'Email déjà utilisé.', {
          email: 'Un compte existe déjà avec cet email.',
        });
      }
      throw error;
    }

    await setSessionUserId(created.id);
    setUser(created);
    return created;
  }, []);

  const signIn = useCallback(async ({ email, password }) => {
    const fieldErrors = validateLogin({ email, password });
    if (Object.keys(fieldErrors).length > 0) {
      throw authError(AUTH_ERRORS.VALIDATION, 'Formulaire incomplet.', fieldErrors);
    }

    const db = await getDatabase();
    const credentials = await findUserCredentialsByEmail(db, email);
    const valid = credentials ? verifyPassword(password, credentials.passwordHash) : false;

    if (!credentials || !valid) {
      throw authError(AUTH_ERRORS.INVALID_CREDENTIALS, 'Identifiants incorrects.', {
        form: 'Email ou mot de passe incorrect.',
      });
    }

    const { passwordHash: _passwordHash, ...safeUser } = credentials;
    await setSessionUserId(safeUser.id);
    setUser(safeUser);
    return safeUser;
  }, []);

  const signOut = useCallback(async () => {
    await clearSessionUserId();
    setUser(null);
  }, []);

  const updateProfile = useCallback(
    async (changes) => {
      if (!user) {
        throw authError(AUTH_ERRORS.UNKNOWN, 'Aucun utilisateur connecté.');
      }

      const nextFullName = changes.fullName ?? user.fullName;
      const nextPhone = changes.phoneNumber ?? user.phoneNumber ?? '';
      const nextBio = changes.bio ?? user.bio ?? '';
      const fieldErrors = validateProfile({
        fullName: nextFullName,
        phoneNumber: nextPhone,
        bio: nextBio,
      });
      if (Object.keys(fieldErrors).length > 0) {
        throw authError(AUTH_ERRORS.VALIDATION, 'Formulaire incomplet.', fieldErrors);
      }

      const payload = {
        fullName: String(nextFullName).trim(),
        phoneNumber: String(nextPhone).trim() || null,
        bio: String(nextBio).trim() || null,
      };
      if (changes.profilePicture !== undefined) {
        payload.profilePicture = changes.profilePicture || null;
      }

      const db = await getDatabase();
      const updated = await updateUser(db, user.id, payload);
      setUser(updated);
      return updated;
    },
    [user]
  );

  const value = useMemo(
    () => ({
      user,
      initializing,
      isAuthenticated: Boolean(user),
      signUp,
      signIn,
      signOut,
      updateProfile,
    }),
    [user, initializing, signUp, signIn, signOut, updateProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth doit être utilisé dans un AuthProvider');
  }
  return context;
}
