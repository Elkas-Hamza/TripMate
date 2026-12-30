# Shared foundation — Auth, Profil, design system

Partie **noor** : `Account, Auth & Shared Foundation`.

## Décisions techniques

| Sujet | Décision |
| --- | --- |
| Base de données | Cloud Firestore (`firebase/firestore`), données par utilisateur sous `users/{uid}` |
| Authentification | Firebase Authentication (email / mot de passe) |
| Session | Persistée par Firebase Auth : `AsyncStorage` sur mobile, `localStorage` sur le web |
| Navigation | React Navigation (déjà en place). Écrans publics : `Connexion`, `Inscription`. Écrans protégés : `Main` (tabs), `Favoris`, `DestinationDetail` |
| Thème | `ThemeContext` garde un cache local `AsyncStorage` (`tripmate.theme.mode`) et synchronise `themeMode` dans `users/{uid}` |
| Web | `metro.config.js` : stub `react-native-maps` |
| Langage | JS + JSDoc, pas de TypeScript (cohérence avec le reste du repo) |

La configuration Firebase se fait dans `.env` (voir `docs/firebase-setup.md` et `.env.example`).

## Base de données (Firestore)

```js
// Profil
import { getUserProfile, updateUserProfile } from '../services/firestore/users';

// Favoris
import { addFavorite, removeFavorite, subscribeFavorites } from '../services/firestore/favorites';

// Itinéraire + budget
import { getPlanning, savePlanning } from '../services/firestore/planning';
```

Structure :

```
users/{uid}
  fullName, email, phoneNumber, bio,
  themeMode, createdAt, updatedAt

users/{uid}/favorites/{destinationId}
  destinationId, createdAt

users/{uid}/planning/current
  days, startDate, activities, expenses, budgetLimit, updatedAt

trips/{tripId}
  ownerId, isPublic, title, startDate, endDate, duration, destinations, createdAt, updatedAt

users/{uid}/enrolledTrips/{tripId}
  tripId, joinedAt
```

Les règles sont dans `firestore.rules` : les voyages publics sont visibles aux utilisateurs connectés, mais seul leur propriétaire peut les modifier ou les supprimer. Une inscription est privée et créée immédiatement sous le compte de l'utilisateur.

## Auth

```js
import { useAuth } from '../context/AuthContext';

const { user, initializing, isAuthenticated, signUp, signIn, signOut, updateProfile } = useAuth();
```

- `signUp({ fullName, email, password, confirmPassword })` : crée le compte Firebase Auth, le profil Firestore et les favoris par défaut.
- `signIn({ email, password })`
- `updateProfile({ fullName, phoneNumber, bio })`
- `signOut()`

Les erreurs sont des `Error` avec `code` (`AUTH_ERRORS.*`) et `fieldErrors` (`{ champ: message }`).
`confirmPassword` n'existe que dans le formulaire, jamais en base.

`user` : `{ id, fullName, email, phoneNumber, bio, themeMode, createdAt, updatedAt }`.

## Design system (`src/components/ui`)

```js
import { Avatar, Button, Card, InputField, Screen, Skeleton, Tabs } from '../components/ui';
```

- `Button` : `title`, `onPress`, `variant` (`primary` | `secondary` | `ghost` | `danger`), `size` (`sm` | `md` | `lg`), `icon`, `loading`, `loadingTitle`, `disabled`, `fullWidth`
- `Card` : conteneur `surface` + bordure, `onPress` optionnel
- `InputField` : `label`, `value`, `onChangeText`, `error`, `hint`, `secureTextEntry` (bouton œil intégré), `multiline`, `icon`, `inputRef`
- `Skeleton` : `width`, `height`, `radius`
- `Tabs` : `items=[{ key, label }]`, `value`, `onChange`, `scrollable`
- `Screen` : `scroll`, `padded`, safe areas haut/bas
- `Avatar` : `name` (initiales), `size`

Tokens dans `src/theme/theme.js` : couleurs existantes + `surfaceAlt`, `danger`, `dangerSoft`, `success`, `spacing`, `radius`, `typography`.

```js
const { theme, mode, setMode, toggleMode } = useTheme();
```

## Validation

`src/utils/validation.js` : `validateSignup`, `validateLogin`, `validateProfile` (retournent `{ champ: message }`), constantes `PASSWORD_MIN_LENGTH`, `FULL_NAME_MAX_LENGTH`, `BIO_MAX_LENGTH`, `PHONE_MAX_LENGTH`.

## Vérifications effectuées

- `npx expo lint` : aucun problème dans les fichiers ajoutés (4 erreurs préexistantes dans `BudgetScreen.js` et `ItineraryScreen.js`)
- `npx expo export --platform web` : bundle OK
- Parcours web testé dans Chrome headless : inscription, validation, session persistée après rechargement, sauvegarde du profil, déconnexion, mauvais mot de passe, connexion
