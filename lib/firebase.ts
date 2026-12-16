'use client';

import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type Auth,
} from 'firebase/auth';

interface PublicFirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
}

const envConfig: PublicFirebaseConfig | null =
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
  process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN &&
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
    ? {
        apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
        authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
        projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      }
    : null;

let cachedConfig: PublicFirebaseConfig | null = envConfig;
let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;

export async function getFirebaseClientAuth(): Promise<Auth | null> {
  if (cachedAuth) return cachedAuth;

  if (!cachedConfig) {
    try {
      const res = await fetch('/api/auth/config', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { config: PublicFirebaseConfig | null };
        cachedConfig = data.config;
      }
    } catch {
      cachedConfig = null;
    }
  }

  if (!cachedConfig || !cachedConfig.apiKey || !cachedConfig.projectId) {
    return null;
  }

  cachedApp = getApps().length ? getApp() : initializeApp(cachedConfig);
  cachedAuth = getAuth(cachedApp);
  return cachedAuth;
}

export async function signInWithGoogle() {
  const auth = await getFirebaseClientAuth();
  if (!auth) {
    throw new Error(
      'Google sign-in is not configured in this preview environment. Local guest mode remains active.',
    );
  }
  const provider = new GoogleAuthProvider();
  return signInWithPopup(auth, provider);
}

export async function logOut() {
  const auth = await getFirebaseClientAuth();
  if (!auth) return;
  await signOut(auth);
}

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const auth = await getFirebaseClientAuth();
  const headers = new Headers(init.headers);
  if (auth) {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (user) {
      const token = await user.getIdToken();
      headers.set('Authorization', `Bearer ${token}`);
    }
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}
