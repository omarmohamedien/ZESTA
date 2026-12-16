import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NextResponse } from 'next/server';

export async function GET() {
  if (
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN &&
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
  ) {
    return NextResponse.json({
      config: {
        apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
        authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
        projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      },
    });
  }

  const configPath = join(process.cwd(), 'firebase-applet-config.json');
  if (existsSync(configPath)) {
    try {
      const parsed = JSON.parse(readFileSync(configPath, 'utf8')) as {
        apiKey?: string;
        authDomain?: string;
        projectId?: string;
      };
      if (parsed.apiKey && parsed.projectId && parsed.projectId !== 'remixed-project-id') {
        return NextResponse.json({
          config: {
            apiKey: parsed.apiKey,
            authDomain: parsed.authDomain ?? `${parsed.projectId}.firebaseapp.com`,
            projectId: parsed.projectId,
          },
        });
      }
    } catch {
      return NextResponse.json({ config: null });
    }
  }

  return NextResponse.json({ config: null });
}
