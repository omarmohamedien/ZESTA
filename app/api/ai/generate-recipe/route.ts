import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyBearerRequest } from '@/lib/auth-server';
import { extractGeminiErrorStatus, generateCustomRecipeWithAI } from '@/lib/ai/gemini';
import { checkRateLimit } from '@/lib/rate-limit';
import { ensureDatabaseReady, saveGeneratedRecipeRow } from '@/src/db/queries.ts';
import type { InventoryItem, UserPreferences } from '@/lib/types';

const RequestSchema = z.object({
  craving: z.string().max(300).optional(),
  language: z.enum(['en', 'ar']).default('en'),
  inventory: z.array(z.any()).default([]),
  preferences: z.any(),
});

export async function POST(req: Request) {
  const user = await verifyBearerRequest(req);
  const rateKey = user ? `gen:${user.uid}` : `gen:${req.headers.get('x-forwarded-for') ?? 'guest'}`;
  const rl = checkRateLimit(rateKey, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Please retry in ${rl.retryAfterSeconds}s.` },
      { status: 429 },
    );
  }

  try {
    const parsed = RequestSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid recipe generation request.' }, { status: 400 });
    }

    const preferences: UserPreferences = {
      cuisines: parsed.data.preferences?.cuisines ?? [],
      favoriteIngredients: parsed.data.preferences?.favoriteIngredients ?? [],
      dislikedIngredients: parsed.data.preferences?.dislikedIngredients ?? [],
      allergies: parsed.data.preferences?.allergies ?? [],
      dietaryRestrictions: parsed.data.preferences?.dietaryRestrictions ?? [],
      cookingSkill: parsed.data.preferences?.cookingSkill ?? 'intermediate',
      budgetPreference: parsed.data.preferences?.budgetPreference ?? 'moderate',
      preferredCookingTime: parsed.data.preferences?.preferredCookingTime ?? 45,
      defaultServings: parsed.data.preferences?.defaultServings ?? 2,
      onboardingCompleted: true,
    };

    const inventory = (parsed.data.inventory ?? []) as InventoryItem[];

    const { recipe, modelUsed } = await generateCustomRecipeWithAI({
      inventory,
      preferences,
      craving: parsed.data.craving,
      language: parsed.data.language,
    });

    if (user && ensureDatabaseReady()) {
      await saveGeneratedRecipeRow(user.uid, user.email ?? `${user.uid}@zesta.local`, recipe);
    }

    return NextResponse.json({ recipe, modelUsed });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Recipe generation failed.';
    const status = extractGeminiErrorStatus(err);
    return NextResponse.json({ error: message }, { status });
  }
}
