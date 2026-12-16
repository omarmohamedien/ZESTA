import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyBearerRequest } from '@/lib/auth-server';
import { askPersonalChefWithAI, extractGeminiErrorStatus } from '@/lib/ai/gemini';
import { checkRateLimit } from '@/lib/rate-limit';
import { appendChefMessages, ensureDatabaseReady } from '@/src/db/queries.ts';
import type { InventoryItem, Recipe, UserPreferences } from '@/lib/types';

const RequestSchema = z.object({
  question: z.string().trim().min(1).max(1200),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string(),
      }),
    )
    .default([]),
  inventory: z.array(z.any()).default([]),
  preferences: z.any().default({}),
  activeRecipe: z.any().nullable().optional(),
  currentStepNumber: z.number().int().min(0).optional(),
  language: z.enum(['en', 'ar']).default('en'),
});

export async function POST(req: Request) {
  const user = await verifyBearerRequest(req);
  const rateKey = user ? `chef:${user.uid}` : `chef:${req.headers.get('x-forwarded-for') ?? 'guest'}`;
  const rl = checkRateLimit(rateKey, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Please retry in ${rl.retryAfterSeconds}s.` },
      { status: 429 },
    );
  }

  try {
    const parsed = RequestSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Please enter a valid cooking question.' }, { status: 400 });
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

    const { reply, modelUsed } = await askPersonalChefWithAI({
      question: parsed.data.question,
      history: parsed.data.history,
      inventory: parsed.data.inventory as InventoryItem[],
      preferences,
      activeRecipe: (parsed.data.activeRecipe as Recipe | null) ?? null,
      currentStepNumber: parsed.data.currentStepNumber,
      language: parsed.data.language,
    });

    if (user && ensureDatabaseReady()) {
      await appendChefMessages(user.uid, user.email ?? `${user.uid}@zesta.local`, [
        {
          role: 'user',
          content: parsed.data.question,
          recipeSlug: (parsed.data.activeRecipe as Recipe | null)?.slug,
        },
        {
          role: 'assistant',
          content: reply,
          recipeSlug: (parsed.data.activeRecipe as Recipe | null)?.slug,
        },
      ]);
    }

    return NextResponse.json({ reply, modelUsed });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI Chef could not respond.';
    const status = extractGeminiErrorStatus(err);
    return NextResponse.json({ error: message }, { status });
  }
}
