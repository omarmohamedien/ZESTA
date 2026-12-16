import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyBearerRequest } from '@/lib/auth-server';
import {
  deleteUserAccountData,
  ensureDatabaseReady,
  fetchUserWorkspace,
  updateUserProfileAndPreferences,
} from '@/src/db/queries.ts';

const UpdatePayloadSchema = z.object({
  profile: z
    .object({
      displayName: z.string().min(1).max(80).optional(),
      preferredLanguage: z.enum(['en', 'ar']).optional(),
      timezone: z.string().min(1).max(64).optional(),
      measurementSystem: z.enum(['metric', 'imperial']).optional(),
      notificationsEnabled: z.boolean().optional(),
    })
    .optional(),
  preferences: z
    .object({
      cuisines: z.array(z.string()).optional(),
      favoriteIngredients: z.array(z.string()).optional(),
      dislikedIngredients: z.array(z.string()).optional(),
      allergies: z.array(z.string()).optional(),
      dietaryRestrictions: z.array(z.string()).optional(),
      cookingSkill: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
      budgetPreference: z.enum(['budget', 'moderate', 'premium']).optional(),
      preferredCookingTime: z.number().int().min(5).max(300).optional(),
      defaultServings: z.number().int().min(1).max(24).optional(),
      onboardingCompleted: z.boolean().optional(),
    })
    .optional(),
});

export async function GET(req: Request) {
  const user = await verifyBearerRequest(req);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!ensureDatabaseReady()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
  }
  try {
    const workspace = await fetchUserWorkspace(user.uid, user.email ?? `${user.uid}@zesta.local`);
    return NextResponse.json({ workspace });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load workspace';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const user = await verifyBearerRequest(req);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!ensureDatabaseReady()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
  }
  try {
    const body = await req.json();
    const parsed = UpdatePayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid settings payload' }, { status: 400 });
    }
    await updateUserProfileAndPreferences(
      user.uid,
      user.email ?? `${user.uid}@zesta.local`,
      parsed.data,
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update settings';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const user = await verifyBearerRequest(req);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!ensureDatabaseReady()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
  }
  try {
    await deleteUserAccountData(user.uid);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete user data';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
