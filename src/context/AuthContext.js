import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile as updateFirebaseProfile,
} from 'firebase/auth';
import { getFirebaseAuth } from '../services/firebase';
import {
  createUserProfile,
  ensureUserProfile,
  normalizeUser,
  updateUserProfile,
} from '../services/firestore/users';
import { DEFAULT_FAVORITE_IDS, seedFavorites } from '../services/firestore/favorites';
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
  CONFIGURATION: 'CONFIGURATION',
  UNKNOWN: 'UNKNOWN',
};

function authError(code, message, fieldErrors) {
  const error = new Error(message);
  error.code = code;
  error.fieldErrors = fieldErrors || {};
  return error;
}

function mapFirebaseAuthError(error, context) {
  const code = error?.code;

  if (code === 'FIREBASE_NOT_CONFIGURED') {
    return authError(AUTH_ERRORS.CONFIGURATION, error.message);
  }

  if (context === 'signup') {
    if (code === 'auth/email-already-in-use') {
      return authError(AUTH_ERRORS.EMAIL_TAKEN, 'Email déjà utilisé.', {
        email: 'Un compte existe déjà avec cet email.',
      });
    }
    if (code === 'auth/invalid-email') {
      return authError(AUTH_ERRORS.VALIDATION, 'Formulaire incomplet.', {
        email: 'Adresse email invalide.',
      });
    }
    if (code === 'auth/weak-password') {
      return authError(AUTH_ERRORS.VALIDATION, 'Formulaire incomplet.', {
        password: 'Le mot de passe est trop faible.',
      });
    }
    if (code === 'auth/operation-not-allowed') {
      return authError(
        AUTH_ERRORS.UNKNOWN,
        'La connexion par email n’est pas activée dans Firebase Authentication.'
      );
    }
  }

  if (context === 'signin') {
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found' ||
      code === 'auth/invalid-email'
    ) {
      return authError(AUTH_ERRORS.INVALID_CREDENTIALS, 'Identifiants incorrects.', {
        form: 'Email ou mot de passe incorrect.',
      });
    }
    if (code === 'auth/too-many-requests') {
      return authError(
        AUTH_ERRORS.UNKNOWN,
        'Trop de tentatives. Réessayez dans quelques minutes.'
      );
    }
    if (code === 'auth/operation-not-allowed') {
      return authError(
        AUTH_ERRORS.UNKNOWN,
        'La connexion par email n’est pas activée dans Firebase Authentication.'
      );
    }
  }

  if (code === 'auth/network-request-failed') {
    return authError(
      AUTH_ERRORS.UNKNOWN,
      'Connexion Internet requise. Vérifiez votre réseau puis réessayez.'
    );
  }

  return authError(AUTH_ERRORS.UNKNOWN, error?.message || 'Une erreur est survenue.');
}

function fallbackUser(firebaseUser) {
  return normalizeUser(firebaseUser.uid, {
    fullName:
      firebaseUser.displayName ||
      (firebaseUser.email ? firebaseUser.email.split('@')[0] : 'Voyageur'),
    email: firebaseUser.email || '',
    createdAt: firebaseUser.metadata?.creationTime || new Date().toISOString(),
  });
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const signingUpRef = useRef(false);

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    let auth;

    try {
      auth = getFirebaseAuth();
    } catch (error) {
      console.warn('Initialisation Firebase impossible', error);
      Promise.resolve().then(() => {
        if (active) setInitializing(false);
      });
      return () => {
        active = false;
      };
    }

    unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!active) return;

      if (!firebaseUser) {
        setUser(null);
        setInitializing(false);
        return;
      }

      if (signingUpRef.current) return;

      try {
        const profile = await ensureUserProfile(firebaseUser.uid, {
          fullName: fallbackUser(firebaseUser).fullName,
          email: fallbackUser(firebaseUser).email,
        });
        if (active) setUser(profile);
      } catch (error) {
        console.warn('Chargement du profil Firestore impossible', error);
        if (active) setUser(fallbackUser(firebaseUser));
      } finally {
        if (active) setInitializing(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signUp = useCallback(async ({ fullName, email, password, confirmPassword }) => {
    const fieldErrors = validateSignup({ fullName, email, password, confirmPassword });
    if (Object.keys(fieldErrors).length > 0) {
      throw authError(AUTH_ERRORS.VALIDATION, 'Formulaire incomplet.', fieldErrors);
    }

    signingUpRef.current = true;
    try {
      const auth = getFirebaseAuth();
      const credential = await createUserWithEmailAndPassword(
        auth,
        String(email).trim().toLowerCase(),
        password
      );
      const uid = credential.user.uid;

      try {
        const profile = await createUserProfile(uid, { fullName, email });
        await Promise.all([
          updateFirebaseProfile(credential.user, { displayName: profile.fullName }),
          seedFavorites(uid, DEFAULT_FAVORITE_IDS).catch((error) => {
            console.warn('Initialisation des favoris impossible', error);
          }),
        ]);
        setUser(profile);
        return profile;
      } catch (error) {
        try {
          await deleteUser(credential.user);
        } catch (cleanupError) {
          console.warn('Nettoyage du compte Firebase impossible', cleanupError);
        }
        throw error;
      }
    } catch (error) {
      throw mapFirebaseAuthError(error, 'signup');
    } finally {
      signingUpRef.current = false;
    }
  }, []);

  const signIn = useCallback(async ({ email, password }) => {
    const fieldErrors = validateLogin({ email, password });
    if (Object.keys(fieldErrors).length > 0) {
      throw authError(AUTH_ERRORS.VALIDATION, 'Formulaire incomplet.', fieldErrors);
    }

    try {
      const auth = getFirebaseAuth();
      const credential = await signInWithEmailAndPassword(
        auth,
        String(email).trim().toLowerCase(),
        password
      );

      let profile;
      try {
        profile = await ensureUserProfile(credential.user.uid, {
          fullName: fallbackUser(credential.user).fullName,
          email: fallbackUser(credential.user).email,
        });
      } catch (error) {
        console.warn('Chargement du profil Firestore impossible', error);
        profile = fallbackUser(credential.user);
      }

      setUser(profile);
      return profile;
    } catch (error) {
      throw mapFirebaseAuthError(error, 'signin');
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await firebaseSignOut(getFirebaseAuth());
      setUser(null);
    } catch (error) {
      throw mapFirebaseAuthError(error, 'signout');
    }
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

      try {
        const updated = await updateUserProfile(user.id, payload);
        if (payload.fullName) {
          try {
            const currentUser = getFirebaseAuth().currentUser;
            if (currentUser) {
              await updateFirebaseProfile(currentUser, {
                displayName: payload.fullName,
              });
            }
          } catch (error) {
            console.warn('Mise à jour du nom Firebase impossible', error);
          }
        }
        setUser(updated);
        return updated;
      } catch (error) {
        console.warn('Mise à jour du profil Firestore impossible', error);
        throw authError(
          AUTH_ERRORS.UNKNOWN,
          'Impossible d’enregistrer les modifications. Vérifiez votre connexion.'
        );
      }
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
