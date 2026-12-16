import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyBearerRequest } from '@/lib/auth-server';
import {
  checkFridgePhotoSafetyWithDecision,
  extractDecisionErrorStatus,
  scoreCookMatchesWithDecision,
  triageIngredientWithDecision,
} from '@/lib/ai/decisions';
import { checkRateLimit } from '@/lib/rate-limit';
import type { InventoryItem, Recipe, UserPreferences } from '@/lib/types';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

const DecisionRequestSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('triage_ingredient'),
    name: z.string().trim().min(1).max(120),
    notes: z.string().max(300).optional(),
  }),
  z.object({
    mode: z.literal('score_recipes'),
    inventory: z.array(z.any()).default([]),
    preferences: z.any().default({}),
    recipes: z.array(z.any()).min(1).max(20),
  }),
  z.object({
    mode: z.literal('photo_gate'),
    base64Data: z.string().min(20),
    mimeType: z.string(),
  }),
]);

export async function POST(req: Request) {
  const user = await verifyBearerRequest(req);
  const rateKey = user
    ? `decision:${user.uid}`
    : `decision:${req.headers.get('x-forwarded-for') ?? 'guest'}`;
  const rl = checkRateLimit(rateKey, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Please retry in ${rl.retryAfterSeconds}s.` },
      { status: 429 },
    );
  }

  try {
    const parsed = DecisionRequestSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid decision request payload.' }, { status: 400 });
    }

    const body = parsed.data;

    if (body.mode === 'triage_ingredient') {
      const decision = await triageIngredientWithDecision({
        name: body.name,
        notes: body.notes,
      });
      return NextResponse.json({ decision });
    }

    if (body.mode === 'score_recipes') {
      const preferences: UserPreferences = {
        cuisines: body.preferences?.cuisines ?? [],
        favoriteIngredients: body.preferences?.favoriteIngredients ?? [],
        dislikedIngredients: body.preferences?.dislikedIngredients ?? [],
        allergies: body.preferences?.allergies ?? [],
        dietaryRestrictions: body.preferences?.dietaryRestrictions ?? [],
        cookingSkill: body.preferences?.cookingSkill ?? 'intermediate',
        budgetPreference: body.preferences?.budgetPreference ?? 'moderate',
        preferredCookingTime: body.preferences?.preferredCookingTime ?? 45,
        defaultServings: body.preferences?.defaultServings ?? 2,
        onboardingCompleted: true,
      };
      const result = await scoreCookMatchesWithDecision({
        inventory: body.inventory as InventoryItem[],
        preferences,
        recipes: body.recipes as Recipe[],
      });
      return NextResponse.json(result);
    }

    if (!ALLOWED_MIME.has(body.mimeType)) {
      return NextResponse.json(
        { error: 'Unsupported image format. Please use JPEG, PNG, or WebP.' },
        { status: 400 },
      );
    }

    const gate = await checkFridgePhotoSafetyWithDecision({
      base64Data: body.base64Data,
      mimeType: body.mimeType,
    });
    return NextResponse.json({ gate });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Decision API call failed.';
    const status = extractDecisionErrorStatus(err);
    return NextResponse.json({ error: message }, { status });
  }
}
