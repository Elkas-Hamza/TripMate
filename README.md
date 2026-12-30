# TripMate

TripMate is a mobile travel application built with React Native and Expo.

## Prerequisites

- Git
- Node.js
- npm
- The Expo Go app 

## Clone and start the app

1. Clone the repository:

   ```bash
   git clone https://github.com/Elkas-Hamza/TripMate.git
   ```

2. Enter the project directory:

   ```bash
   cd TripMate
   ```

3. Install the dependencies:

   ```bash
   npm install
   ```

4. Configure Firebase:

   ```bash
   cp .env.example .env
   ```

   Fill in the `EXPO_PUBLIC_FIREBASE_*` values from your Firebase web app config, enable Email/Password authentication, publish the Firestore rules from `firestore.rules`, and seed the shared destination catalog with `npm run seed:destinations`. See [`docs/firebase-setup.md`](docs/firebase-setup.md) for the full guide.

5. Start the Expo development server:

   ```bash
   npx expo start -c
   ```


