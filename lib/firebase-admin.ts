import 'server-only';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';

interface FirebaseAppletConfig {
  projectId?: string;
  apiKey?: string;
  authDomain?: string;
}

function loadFirebaseProjectId(): string | undefined {
  if (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) {
    return process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  }
  const configPath = join(process.cwd(), 'firebase-applet-config.json');
  if (existsSync(configPath)) {
    try {
      const parsed = JSON.parse(readFileSync(configPath, 'utf8')) as FirebaseAppletConfig;
      if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
        return parsed.projectId;
      }
    } catch (error) {
      console.error('Failed to read firebase-applet-config.json:', error);
    }
  }
  return undefined;
}

export function getAdminAuth(): Auth | null {
  const projectId = loadFirebaseProjectId();
  if (!projectId) {
    return null;
  }
  const adminApp = getApps().length ? getApp() : initializeApp({ projectId });
  return getAuth(adminApp);
}
