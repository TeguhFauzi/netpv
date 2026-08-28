import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { getAuth, signInAnonymously } from 'firebase/auth';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

// Reuse the existing app instance to avoid re-initialization during Next.js HMR / RSC.
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

/**
 * Firestore with offline persistence.
 *
 * On the client we enable an IndexedDB-backed cache so that:
 *   - reads work while offline (served `fromCache`),
 *   - writes are queued locally and flushed automatically on reconnect
 *     (surfaced in the UI via `hasPendingWrites`).
 *
 * `persistentMultipleTabManager` keeps the cache consistent across tabs.
 *
 * On the server (SSR / RSC) IndexedDB is unavailable, so we fall back to the
 * default in-memory Firestore instance. `initializeFirestore` must only run
 * once per app, hence the `getApps()`-style guard via try/catch.
 */
function createDb() {
  if (typeof window === 'undefined') {
    return getFirestore(app);
  }
  try {
    return initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    // Already initialized (e.g. Fast Refresh) — reuse the existing instance.
    return getFirestore(app);
  }
}

export const db = createDb();
export const auth = getAuth(app);

let signInPromise: Promise<unknown> | null = null;

/**
 * Ensures the client has a Firebase auth session (anonymous) so Firestore
 * security rules can require `request.auth != null`. Safe to call repeatedly;
 * the sign-in only happens once.
 */
export function ensureFirebaseAuth() {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (auth.currentUser) return Promise.resolve(auth.currentUser);
  if (!signInPromise) {
    signInPromise = signInAnonymously(auth).catch((err) => {
      signInPromise = null;
      throw err;
    });
  }
  return signInPromise;
}

export { app };
