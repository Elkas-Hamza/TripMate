# Firebase setup (Firestore + Authentication)

TripMate stores accounts, profiles, favorites, itinerary and budget data in **Cloud Firestore**, and authenticates users with **Firebase Authentication** (email/password).

## 1. Create the Firebase project

1. Go to [console.firebase.google.com](https://console.firebase.google.com) and create a project.
2. Add a **Web app** to the project (Project settings → General → Your apps → `</>`).
3. Copy the `firebaseConfig` values into `.env` (copy `.env.example` first):

```env
EXPO_PUBLIC_FIREBASE_API_KEY=...
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=...
EXPO_PUBLIC_FIREBASE_PROJECT_ID=...
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=...
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
EXPO_PUBLIC_FIREBASE_APP_ID=...
```

> Expo only exposes variables prefixed with `EXPO_PUBLIC_`. Restart the dev server (`npx expo start -c`) after editing `.env`.

## 2. Enable Email/Password authentication

Firebase Console → **Authentication** → Get started → **Sign-in method** → enable **Email/Password**.

## 3. Create the Firestore database

Firebase Console → **Firestore Database** → Create database.

Then open the **Rules** tab and paste the contents of [`firestore.rules`](../firestore.rules):

```rules
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    match /destinations/{destinationId} {
      allow read: if true;
      allow write: if false;
    }

    match /trips/{tripId} {
      allow create: if request.auth != null
        && request.resource.data.ownerId == request.auth.uid;
      allow read: if request.auth != null
        && (resource.data.ownerId == request.auth.uid || resource.data.isPublic == true);
      allow update: if request.auth != null
        && resource.data.ownerId == request.auth.uid
        && request.resource.data.ownerId == resource.data.ownerId;
      allow delete: if request.auth != null
        && resource.data.ownerId == request.auth.uid;
    }

    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;

      match /favorites/{favoriteId} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
      }
      match /planning/{planningId} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
      }
      match /enrolledTrips/{tripId} {
        allow create: if request.auth != null
          && request.auth.uid == userId
          && request.resource.data.tripId == tripId
          && get(/databases/$(database)/documents/trips/$(tripId)).data.isPublic == true
          && get(/databases/$(database)/documents/trips/$(tripId)).data.ownerId != userId;
        allow read, delete: if request.auth != null && request.auth.uid == userId;
        allow update: if false;
      }
      match /trips/{tripId} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
      }
    }
  }
}
```

Publish the rules. Each user can only access their own data.

## 4. Seed the shared destination catalog

Trip creation still uses the shared `destinations` catalog in Firestore. To seed the five starter destinations that trip creators can choose from, use a Google Cloud service account with Firestore access:

1. In Google Cloud Console → IAM & Admin → Service Accounts, create a service account for catalog seeding and grant the least required Firestore write role (for example **Cloud Datastore User**). Create and download a JSON key.
2. Save that file locally outside Git (the repo ignores `*service-account*.json` files), then set its path in `.env` or your shell:
   ```env
   GOOGLE_APPLICATION_CREDENTIALS=./firebase-service-account.json
   ```
3. Run this once from the project root:
   ```bash
   npm run seed:destinations
   ```
   The script reads `src/data/destinations.json` and writes each item as `destinations/{id}`. It overwrites matching IDs, so rerunning safely refreshes the starter catalog. Keep the service-account key private; never commit or share it in the repo.
4. Publish the rules from `firestore.rules`. The catalog is readable by app users and not writable from the client; per-user data remains private.

## 5. Data model

```
destinations/{destinationId}
  id, name, country, countryCode, capital, language, region, currency,
  category, rating, description, highlights, latitude, longitude, image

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

- **Accounts** are managed by Firebase Authentication (passwords never touch Firestore).
- **Profile, favorites, itinerary and budget** are stored in Firestore.
- **User-created trips** live in the separate top-level `trips` collection. Every trip has an immutable `ownerId`; only trips with `isPublic: true` appear in Explorer. Owners alone can edit/delete; public trip data is readable to signed-in users.
- **Enrollment** is an immediate, private record at `users/{uid}/enrolledTrips/{tripId}`. A user can only create/read/delete their own enrollment, and only while the trip is public.
- Existing trips from `users/{uid}/trips` are copied to the root collection the first time that user's trips are opened, then the old copies are removed after verification.
- **Trip destination choices** use the shared top-level `destinations` catalog; `src/data/destinations.json` is its seed source and local lookup for other screens.
- **Theme preference** is stored locally for instant startup and synced to `users/{uid}.themeMode`.

## 6. Sharing the database with the team

All 6 developers share **one Firebase project**, and therefore one Firestore database and one Authentication user pool:

1. The project owner goes to Firebase Console → **Project settings** → **Users and permissions** → **Add user**, and invites each teammate's Google email. Give them the **Editor** role (or Owner only to the project lead).
2. Each teammate accepts the email invite and opens the same Firebase project.
3. Each teammate creates their own local `.env` (it is gitignored) and copies the **same** web app config values into it:
   ```bash
   cp .env.example .env
   # paste the same EXPO_PUBLIC_FIREBASE_* values from Project settings → Your apps → Web app
   ```
   Share those values privately with the team (password manager / private chat). Do **not** commit `.env`; if someone changes the Firebase project, update everyone's `.env`.
4. Enable **Email/Password** authentication and publish `firestore.rules` once in the shared project. Everyone uses the same config, so all accounts/sessions/favorites/itineraries/budgets read and write the same Firestore database.
5. User profiles, favorites, planning data, and enrollment records remain private to their owner. Published trips are visible to signed-in users; only the trip creator can edit or delete them. The team can inspect data in the Firebase Console.

Optional: if you want a separate test database so development experiments don't touch real users' data, create a second Firebase project (e.g. `tripmate-dev`) and use its config locally, while keeping `tripmate-prod` for the main database.

## 7. Run the app

```bash
npm install
npx expo start -c
```

Existing local SQLite accounts/favorites/itinerary are not migrated: create a new account in the app after switching to Firebase.
