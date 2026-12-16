import 'server-only';
import { GoogleGenAI } from '@google/genai';
import type {
  FridgeScanResult,
  InventoryItem,
  Language,
  Recipe,
  UserPreferences,
} from '../types';
import { validateGeneratedRecipe } from '../recipe-engine';

const MODEL_TIERS: Array<{ model: string; thinkingLevel?: 'high' }> = [
  { model: 'gemini-4-hydrogen', thinkingLevel: 'high' },
  { model: 'gemini-3.5-flash-lite' },
];

// Short in-process cooldown (5 minutes) so a free-tier key with limit=0 on a paid model
// does not stall every subsequent request waiting on repeated 429 responses.
const modelCooldownUntil = new Map<string, number>();

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function isQuotaOrPaidModelError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number; statusCode?: number })?.status ??
    (err as { statusCode?: number })?.statusCode;
  return (
    status === 429 ||
    status === 403 ||
    /429|403|RESOURCE_EXHAUSTED|PERMISSION_DENIED|too_many_requests|rate limit|paid|quota/i.test(msg)
  );
}

export function extractGeminiErrorStatus(err: unknown): number {
  const msg = err instanceof Error ? err.message : String(err);
  if (/GEMINI_API_KEY/i.test(msg)) return 503;
  const status =
    (err as { status?: number; statusCode?: number })?.status ??
    (err as { statusCode?: number })?.statusCode;
  if (status === 429 || /429|too_many_requests|rate limit|RESOURCE_EXHAUSTED/i.test(msg)) return 429;
  if (status === 403 || /403|PERMISSION_DENIED/i.test(msg)) return 403;
  if (status === 400 || /400|API_KEY_INVALID|INVALID_ARGUMENT/i.test(msg)) return 400;
  return 500;
}

async function runInteractionWithHighThinking(params: {
  input: unknown;
  systemInstruction: string;
  responseFormat?: {
    type: 'text';
    mime_type: 'application/json';
    schema?: Record<string, unknown>;
  };
}): Promise<{ text: string; modelUsed: string }> {
  const ai = getClient();
  const now = Date.now();

  const callTier = async (tier: { model: string; thinkingLevel?: 'high' }) => {
    const interaction = await ai.interactions.create(
      {
        model: tier.model,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        input: params.input as any,
        system_instruction: params.systemInstruction,
        ...(tier.thinkingLevel
          ? { generation_config: { thinking_level: tier.thinkingLevel } }
          : {}),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        response_format: params.responseFormat as any,
        store: false,
      },
      {
        retries: { strategy: 'none' },
        timeout_ms: 45_000,
      },
    );
    return interaction.output_text?.trim() ?? '';
  };

  let lastErr: unknown = null;
  for (const tier of MODEL_TIERS) {
    const cooldown = modelCooldownUntil.get(tier.model) ?? 0;
    if (cooldown > now) {
      continue;
    }
    try {
      const text = await callTier(tier);
      return { text, modelUsed: tier.model };
    } catch (err) {
      lastErr = err;
      if (isQuotaOrPaidModelError(err)) {
        modelCooldownUntil.set(tier.model, Date.now() + 5 * 60_000);
        continue;
      }
      throw err;
    }
  }

  // If every tier was skipped due to active cooldown, try the last-resort tier directly once
  if (!lastErr) {
    const fallback = MODEL_TIERS[MODEL_TIERS.length - 1];
    const text = await callTier(fallback);
    return { text, modelUsed: fallback.model };
  }

  throw lastErr;
}

export async function analyzeFridgeImageWithAI(params: {
  base64Data: string;
  mimeType: string;
  language: Language;
}): Promise<FridgeScanResult> {
  const schema = {
    type: 'object',
    properties: {
      highConfidence: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            nameAr: { type: 'string' },
            category: {
              type: 'string',
              enum: [
                'Vegetables',
                'Fruits',
                'Meat',
                'Poultry',
                'Seafood',
                'Dairy',
                'Grains',
                'Legumes',
                'Spices',
                'Oils',
                'Sauces',
                'Baking',
                'Other',
              ],
            },
            suggestedStorageLocation: {
              type: 'string',
              enum: ['refrigerator', 'freezer', 'pantry', 'other'],
            },
          },
          required: ['name', 'nameAr', 'category', 'suggestedStorageLocation'],
        },
      },
      uncertain: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            nameAr: { type: 'string' },
            category: {
              type: 'string',
              enum: [
                'Vegetables',
                'Fruits',
                'Meat',
                'Poultry',
                'Seafood',
                'Dairy',
                'Grains',
                'Legumes',
                'Spices',
                'Oils',
                'Sauces',
                'Baking',
                'Other',
              ],
            },
            suggestedStorageLocation: {
              type: 'string',
              enum: ['refrigerator', 'freezer', 'pantry', 'other'],
            },
            reason: { type: 'string' },
            reasonAr: { type: 'string' },
          },
          required: ['name', 'nameAr', 'category', 'suggestedStorageLocation', 'reason', 'reasonAr'],
        },
      },
      unrecognized: {
        type: 'array',
        items: { type: 'string' },
      },
      summary: { type: 'string' },
    },
    required: ['highConfidence', 'uncertain', 'unrecognized', 'summary'],
  };

  const systemInstruction =
    'You are ZESTA Smart Fridge vision analyst. Inspect the image honestly. Separate clearly visible foods into highConfidence, partially obscured/ambiguous foods into uncertain with a brief reason, and non-food or unidentifiable containers into unrecognized. NEVER invent quantities, weights, or expiration dates. Respond in valid JSON only.';

  const prompt =
    params.language === 'ar'
      ? 'حلل صورة الثلاجة هذه وحدد المكونات المرئية بدقة وأمانة دون تخمين الكميات أو تواريخ الصلاحية.'
      : 'Analyze this refrigerator or kitchen image and classify visible food items strictly by visual confidence without inventing quantities or expiration dates.';

  const { text, modelUsed } = await runInteractionWithHighThinking({
    input: [
      {
        type: 'image',
        mime_type: params.mimeType,
        data: params.base64Data,
      },
      {
        type: 'text',
        text: prompt,
      },
    ],
    systemInstruction,
    responseFormat: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
  });

  const parsed = JSON.parse(text || '{}') as Partial<FridgeScanResult>;

  return {
    highConfidence: (parsed.highConfidence ?? []).map((item) => ({
      ...item,
      confidence: 'high',
    })),
    uncertain: (parsed.uncertain ?? []).map((item) => ({
      ...item,
      confidence: 'uncertain',
    })),
    unrecognized: parsed.unrecognized ?? [],
    summary: parsed.summary ?? '',
    modelUsed,
  };
}

export async function generateCustomRecipeWithAI(params: {
  inventory: InventoryItem[];
  preferences: UserPreferences;
  craving?: string;
  language: Language;
}): Promise<{ recipe: Recipe; modelUsed: string }> {
  const schema = {
    type: 'object',
    properties: {
      title: { type: 'string' },
      titleAr: { type: 'string' },
      description: { type: 'string' },
      descriptionAr: { type: 'string' },
      cuisine: { type: 'string' },
      cuisineAr: { type: 'string' },
      mealType: { type: 'string', enum: ['breakfast', 'lunch', 'dinner', 'snack'] },
      difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
      prepTime: { type: 'integer' },
      cookTime: { type: 'integer' },
      servings: { type: 'integer' },
      estimatedCostUsd: { type: 'number' },
      dietaryTags: { type: 'array', items: { type: 'string' } },
      allergens: { type: 'array', items: { type: 'string' } },
      equipment: { type: 'array', items: { type: 'string' } },
      foodSafetyNotes: { type: 'string' },
      foodSafetyNotesAr: { type: 'string' },
      ingredients: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            nameAr: { type: 'string' },
            quantity: { type: 'number' },
            unit: { type: 'string' },
            unitAr: { type: 'string' },
            category: {
              type: 'string',
              enum: [
                'Vegetables',
                'Fruits',
                'Meat',
                'Poultry',
                'Seafood',
                'Dairy',
                'Grains',
                'Legumes',
                'Spices',
                'Oils',
                'Sauces',
                'Baking',
                'Other',
              ],
            },
            essential: { type: 'boolean' },
          },
          required: ['name', 'nameAr', 'quantity', 'unit', 'unitAr', 'category', 'essential'],
        },
      },
      instructions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            stepNumber: { type: 'integer' },
            title: { type: 'string' },
            titleAr: { type: 'string' },
            instruction: { type: 'string' },
            instructionAr: { type: 'string' },
            durationMinutes: { type: 'integer' },
            ingredientsNeeded: { type: 'array', items: { type: 'string' } },
            ingredientsNeededAr: { type: 'array', items: { type: 'string' } },
          },
          required: [
            'stepNumber',
            'title',
            'titleAr',
            'instruction',
            'instructionAr',
            'durationMinutes',
            'ingredientsNeeded',
            'ingredientsNeededAr',
          ],
        },
      },
      nutrition: {
        type: 'object',
        properties: {
          calories: { type: 'integer' },
          protein: { type: 'integer' },
          carbs: { type: 'integer' },
          fat: { type: 'integer' },
          fiber: { type: 'integer' },
          sugar: { type: 'integer' },
          sodium: { type: 'integer' },
        },
        required: ['calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sodium'],
      },
    },
    required: [
      'title',
      'titleAr',
      'description',
      'descriptionAr',
      'cuisine',
      'cuisineAr',
      'mealType',
      'difficulty',
      'prepTime',
      'cookTime',
      'servings',
      'estimatedCostUsd',
      'dietaryTags',
      'allergens',
      'equipment',
      'ingredients',
      'instructions',
      'nutrition',
    ],
  };

  const inventoryNames = params.inventory.map((i) => `${i.name} (${i.quantity} ${i.unit})`).join(', ');
  const systemInstruction = `You are ZESTA Culinary Architect. Generate a complete, practical, bilingual (English & Arabic) recipe tailored to the user's confirmed inventory, skill (${params.preferences.cookingSkill}), max time (${params.preferences.preferredCookingTime} min), and servings (${params.preferences.defaultServings}). STRICTLY EXCLUDE these allergies: ${params.preferences.allergies.join(', ') || 'none'}. Respect dietary restrictions: ${params.preferences.dietaryRestrictions.join(', ') || 'none'}. Never fabricate ratings or external reviews.`;

  const prompt = `Confirmed ingredients in fridge: ${inventoryNames || 'basic pantry staples'}. Favorite cuisines: ${params.preferences.cuisines.join(', ') || 'any'}. User request: ${params.craving || 'Create a delicious everyday meal using available fridge ingredients first.'}`;

  const { text, modelUsed } = await runInteractionWithHighThinking({
    input: prompt,
    systemInstruction,
    responseFormat: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
  });

  const raw = JSON.parse(text || '{}') as Omit<Recipe, 'slug' | 'imageUrl' | 'sourceType'>;
  const slugBase = (raw.title || 'custom-dish')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);

  const recipe: Recipe = {
    ...raw,
    slug: `ai-${slugBase}-${Date.now().toString(36)}`,
    imageUrl: null,
    sourceType: 'ai_generated',
    nutrition: {
      ...raw.nutrition,
      isEstimated: true,
    },
  };

  const check = validateGeneratedRecipe(recipe, params.preferences);
  if (!check.valid) {
    throw new Error(`Generated recipe rejected by safety validator: ${check.errors.join(' ')}`);
  }

  return { recipe, modelUsed };
}

export async function askPersonalChefWithAI(params: {
  question: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  inventory: InventoryItem[];
  preferences: UserPreferences;
  activeRecipe?: Recipe | null;
  currentStepNumber?: number;
  language: Language;
}): Promise<{ reply: string; modelUsed: string }> {
  const inventorySummary = params.inventory
    .slice(0, 30)
    .map((i) => `${i.name} (${i.quantity} ${i.unit}, ${i.storageLocation}${i.expirationDate ? `, exp ${i.expirationDate}` : ''})`)
    .join('; ');

  const recipeContext = params.activeRecipe
    ? `Active recipe: "${params.activeRecipe.title}" (${params.activeRecipe.cuisine}, ${params.activeRecipe.servings} servings).${
        typeof params.currentStepNumber === 'number'
          ? ` Current step ${params.currentStepNumber + 1}/${params.activeRecipe.instructions.length}: "${
              params.activeRecipe.instructions[params.currentStepNumber]?.instruction ?? ''
            }"`
          : ''
      }`
    : 'No active recipe open right now.';

  const systemInstruction = `You are ZESTA AI Personal Chef: friendly, patient, practical, and culinary-accurate.
Language to reply in: ${params.language === 'ar' ? 'Arabic (Natural Modern Standard Arabic)' : 'English'}.
User skill: ${params.preferences.cookingSkill}.
Strict allergies (NEVER suggest these ingredients or substitutions containing them): ${params.preferences.allergies.join(', ') || 'None'}.
Dietary restrictions: ${params.preferences.dietaryRestrictions.join(', ') || 'None'}.
Confirmed Smart Fridge inventory: ${inventorySummary || 'Empty'}.
${recipeContext}
Food safety rules: Give accurate safe internal cooking temperatures (e.g. 74°C/165°F for poultry, 63°C/145°F for whole fish), never recommend tasting raw meat or unsafe storage.`;

  const historyLines = params.history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'Cook' : 'Chef'}: ${m.content}`)
    .join('\n');

  const input = historyLines
    ? `${historyLines}\nCook: ${params.question}`
    : params.question;

  const { text, modelUsed } = await runInteractionWithHighThinking({
    input,
    systemInstruction,
  });

  return {
    reply: text || (params.language === 'ar' ? 'عذراً، لم أتمكن من صياغة إجابة الآن.' : 'Sorry, I could not formulate an answer right now.'),
    modelUsed,
  };
}
