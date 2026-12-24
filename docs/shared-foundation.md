# Shared foundation — Auth, Profil, design system

Partie **noor** : `Account, Auth & Shared Foundation`.

## Décisions techniques

| Sujet | Décision |
| --- | --- |
| Base de données | `expo-sqlite` (fichier `tripmate.db`), migrations par `PRAGMA user_version` |
| Hachage mot de passe | PBKDF2-HMAC-SHA256 via `@noble/hashes` (JS pur, compatible Expo Go), 10 000 itérations, sel 16 octets (`expo-crypto`) |
| Format du hash | `pbkdf2-sha256$<itérations>$<sel hex>$<hash hex>` dans `users.password_hash` |
| Session | id utilisateur dans `expo-secure-store` (natif) / `AsyncStorage` (web) |
| Navigation | React Navigation (déjà en place). Écrans publics : `Connexion`, `Inscription`. Écrans protégés : `Main` (tabs), `Favoris`, `DestinationDetail` |
| Thème | `ThemeContext` persiste le mode dans `AsyncStorage` (clé `tripmate.theme.mode`) |
| Web | `metro.config.js` : wasm + headers COOP/COEP pour expo-sqlite, stub `react-native-maps` |
| Langage | JS + JSDoc, pas de TypeScript (cohérence avec le reste du repo) |

### Pourquoi 10 000 itérations ?

Hermes (React Native, sans JIT) est ~40× plus lent que V8 sur PBKDF2 en JS pur. Mesures avec Hermes v0.13.0 sur desktop : 1 000 → 44 ms, 10 000 → 406 ms, 50 000 → 2 025 ms, 210 000 → 8 453 ms (soit 15–30 s sur téléphone, le bouton semble bloqué). `expo-crypto` n'expose pas de KDF natif en Expo Go, donc 10 000 itérations est un compromis volontaire (~1–2 s sur mobile), inférieur aux recommandations OWASP (600 000). **À relever dès qu'un KDF natif est disponible** (dev build + `react-native-quick-crypto`). Le format du hash étant auto-descriptif, `verifyPassword` relit le nombre d'itérations stocké : les comptes existants restent valides.

## Base de données

```js
import { getDatabase } from '../database';

const db = await getDatabase(); // ouverte + migrée, instance unique
```

`src/database/users.js` expose : `findUserById`, `findUserByEmail`, `createUser`, `updateUser`, `deleteUser`, `countUsers`.
Les lignes SQL sont en `snake_case`, les objets JS en `camelCase`. `passwordHash` n'est jamais renvoyé hors de `findUserCredentialsByEmail`.

### Ajouter une table (migration)

Dans `src/database/schema.js`, ajouter une entrée à `MIGRATIONS` avec la version suivante :

```js
{
  version: 2,
  name: 'create_trips',
  sql: `
    CREATE TABLE IF NOT EXISTS trips (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_trips_user_id ON trips(user_id);
  `,
}
```

Ne jamais modifier une migration déjà livrée. Pour lier des données à l'utilisateur : `user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE`.

## Auth

```js
import { useAuth } from '../context/AuthContext';

const { user, initializing, isAuthenticated, signUp, signIn, signOut, updateProfile } = useAuth();
```

- `signUp({ fullName, email, password, confirmPassword })`
- `signIn({ email, password })`
- `updateProfile({ fullName, phoneNumber, bio, profilePicture })`
- `signOut()`

Les erreurs sont des `Error` avec `code` (`AUTH_ERRORS.*`) et `fieldErrors` (`{ champ: message }`).
`confirmPassword` n'existe que dans le formulaire, jamais en base.

`user` : `{ id, fullName, email, profilePicture, phoneNumber, bio, createdAt, updatedAt }`.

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
- `Avatar` : `uri`, `name` (initiales de repli), `size`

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
