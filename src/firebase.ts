import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  browserPopupRedirectResolver,
  getAuth,
  initializeAuth,
  inMemoryPersistence,
} from 'firebase/auth';
import { Firestore, initializeFirestore } from 'firebase/firestore';
import rawConfig from '../firebase-applet-config.json';

export interface DriveHubFirebaseConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
  storageBucket: string;
  messagingSenderId: string;
  measurementId: string;
  oAuthClientId: string;
}

const LEGACY_SHARED_PROJECT_IDS = new Set(['quaint-rite-rn50x']);

const viteEnv =
  ((import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {}) as Record<
    string,
    string | undefined
  >;

function cleanEnvValue(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

const resolvedProjectId =
  cleanEnvValue(viteEnv.VITE_FIREBASE_PROJECT_ID) || cleanEnvValue(rawConfig.projectId);

const isIsolatedProject =
  Boolean(resolvedProjectId) && !LEGACY_SHARED_PROJECT_IDS.has(resolvedProjectId);

export const firebaseAppConfig: DriveHubFirebaseConfig = {
  projectId: isIsolatedProject ? resolvedProjectId : '',
  appId:
    cleanEnvValue(viteEnv.VITE_FIREBASE_APP_ID) ||
    (isIsolatedProject ? cleanEnvValue(rawConfig.appId) : ''),
  apiKey:
    cleanEnvValue(viteEnv.VITE_FIREBASE_API_KEY) ||
    (isIsolatedProject ? cleanEnvValue(rawConfig.apiKey) : ''),
  authDomain:
    cleanEnvValue(viteEnv.VITE_FIREBASE_AUTH_DOMAIN) ||
    (isIsolatedProject ? cleanEnvValue(rawConfig.authDomain) : ''),
  firestoreDatabaseId:
    cleanEnvValue(viteEnv.VITE_FIREBASE_DATABASE_ID) ||
    (isIsolatedProject ? cleanEnvValue(rawConfig.firestoreDatabaseId) : '') ||
    '(default)',
  storageBucket:
    cleanEnvValue(viteEnv.VITE_FIREBASE_STORAGE_BUCKET) ||
    (isIsolatedProject ? cleanEnvValue(rawConfig.storageBucket) : ''),
  messagingSenderId:
    cleanEnvValue(viteEnv.VITE_FIREBASE_MESSAGING_SENDER_ID) ||
    (isIsolatedProject ? cleanEnvValue(rawConfig.messagingSenderId) : ''),
  measurementId:
    cleanEnvValue(viteEnv.VITE_FIREBASE_MEASUREMENT_ID) ||
    (isIsolatedProject ? cleanEnvValue(rawConfig.measurementId) : ''),
  oAuthClientId:
    cleanEnvValue(viteEnv.VITE_GOOGLE_OAUTH_CLIENT_ID) ||
    (isIsolatedProject ? cleanEnvValue(rawConfig.oAuthClientId) : ''),
};

export const isFirebaseConfigured = Boolean(
  firebaseAppConfig.apiKey &&
    firebaseAppConfig.projectId &&
    firebaseAppConfig.authDomain &&
    firebaseAppConfig.appId &&
    !LEGACY_SHARED_PROJECT_IDS.has(firebaseAppConfig.projectId)
);

export const activeFirebaseProjectId = firebaseAppConfig.projectId;

const isNodeRuntime =
  typeof (globalThis as { process?: { versions?: { node?: string } } }).process?.versions?.node ===
  'string';

let appInstance: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;
let linkerAuthInstance: Auth | null = null;

if (isFirebaseConfigured) {
  appInstance = getApps().find((a) => a.name === '[DEFAULT]') ?? initializeApp(firebaseAppConfig);
  dbInstance = initializeFirestore(
    appInstance,
    typeof window !== 'undefined' && !isNodeRuntime ? { experimentalForceLongPolling: true } : {},
    firebaseAppConfig.firestoreDatabaseId || '(default)'
  );
  authInstance = getAuth(appInstance);
}

export const db = dbInstance as Firestore;
export const auth = authInstance as Auth;

/**
 * Isolated secondary Firebase Auth instance with in-memory persistence so linking
 * additional Gmail Drive accounts never overwrites the primary workspace session.
 */
export function getDriveLinkerAuth(): Auth | null {
  if (!isFirebaseConfigured) return null;
  if (linkerAuthInstance) return linkerAuthInstance;
  const existing = getApps().find((a) => a.name === 'drivehub-oauth-linker');
  const linkerApp = existing ?? initializeApp(firebaseAppConfig, 'drivehub-oauth-linker');
  linkerAuthInstance = initializeAuth(linkerApp, {
    persistence: inMemoryPersistence,
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  return linkerAuthInstance;
}
