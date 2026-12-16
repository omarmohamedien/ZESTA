import 'server-only';
import { GoogleGenAI } from '@google/genai';
import type {
  FridgePhotoGateDecision,
  IngredientCategory,
  IngredientTriageDecision,
  InventoryItem,
  Recipe,
  RecipeDecisionScore,
  StorageLocation,
  UserPreferences,
} from '../types';

const DECISION_MODEL = 'gemini-decision-1';

function getDecisionsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function extractDecisionErrorStatus(err: unknown): number {
  const msg = err instanceof Error ? err.message : String(err);
  if (/GEMINI_API_KEY/i.test(msg)) return 503;
  const status =
    (err as { status?: number; statusCode?: number })?.status ??
    (err as { statusCode?: number })?.statusCode;
  if (status === 429 || /429|too_many_requests|rate limit|RESOURCE_EXHAUSTED/i.test(msg)) return 429;
  if (status === 403 || /403|PERMISSION_DENIED/i.test(msg)) return 403;
  if (status === 400 || /400|safety|prohibited_content|blocklist|INVALID_ARGUMENT/i.test(msg)) {
    return 400;
  }
  return 500;
}

const PERISHABILITY_CRITERIA = [
  'Shelf-stable dry pantry item lasting months or years at room temperature.',
  'Sturdy produce, root vegetable, or jarred condiment lasting 2 to 4 weeks.',
  'Moderate chilled item or baked good lasting roughly 4 to 7 days.',
  'Highly perishable raw meat, poultry, seafood, dairy, or delicate greens spoiling within 1 to 3 days.',
];

export async function triageIngredientWithDecision(params: {
  name: string;
  notes?: string;
}): Promise<IngredientTriageDecision> {
  const decisionsAi = getDecisionsClient();
  const payload = {
    ingredientName: params.name.trim(),
    notes: params.notes?.trim() || undefined,
  };

  const result = await decisionsAi.decisions.create({
    model: DECISION_MODEL,
    input: [{ type: 'text', text: JSON.stringify(payload) }],
    questions: {
      category: {
        type: 'choice',
        instructions: 'Which ZESTA inventory category best classifies `ingredientName`?',
        criteria: {
          Vegetables: 'Fresh, frozen, or jarred vegetables and culinary herbs.',
          Fruits: 'Fresh, frozen, or dried fruits and citrus.',
          Meat: 'Beef, lamb, veal, or cured red meats.',
          Poultry: 'Chicken, turkey, duck, or poultry cuts.',
          Seafood: 'Fish, shrimp, shellfish, or canned seafood.',
          Dairy: 'Milk, eggs, cheese, butter, yogurt, or cream.',
          Grains: 'Rice, pasta, bread, oats, noodles, or flour grains.',
          Legumes: 'Lentils, chickpeas, beans, or dried peas.',
          Spices: 'Dried spices, herbs, salt, pepper, or seasoning blends.',
          Oils: 'Olive oil, vegetable oil, sesame oil, or ghee.',
          Sauces: 'Soy sauce, tomato paste, vinegar, mustard, or condiments.',
          Baking: 'Sugar, yeast, baking powder, cocoa, or vanilla.',
          Other: 'Beverages or items outside the above culinary categories.',
        },
      },
      storage: {
        type: 'choice',
        instructions: 'Which home storage location best preserves `ingredientName` by default?',
        criteria: {
          refrigerator: 'Fresh dairy, eggs, meats, leafy greens, and opened sauces.',
          freezer: 'Frozen items or long-term raw meat/poultry preservation.',
          pantry: 'Dry grains, legumes, spices, oils, canned goods, onions, potatoes, garlic.',
          other: 'Countertop fruit bowls or specialized storage.',
        },
      },
      cold_chain: {
        type: 'noul',
        instructions:
          'Does `ingredientName` require refrigeration or freezing to stay food-safe and avoid rapid spoilage?',
        criteria: {
          true_description: 'Requires refrigerator or freezer storage.',
          false_description: 'Safely stored at room temperature in a pantry or counter.',
        },
      },
      perishability: {
        type: 'score',
        instructions: 'How perishable is `ingredientName` under normal home storage?',
        criteria: PERISHABILITY_CRITERIA,
      },
    },
  });

  if (!result.answers) {
    throw new Error(
      `Decision API returned no answers${
        result.prompt_feedback ? `: ${JSON.stringify(result.prompt_feedback)}` : '.'
      }`,
    );
  }

  const catAns = result.answers.category;
  const storAns = result.answers.storage;
  const coldAns = result.answers.cold_chain;
  const perAns = result.answers.perishability;

  const category = (catAns?.type === 'choice' ? catAns.choice : 'Other') as IngredientCategory;
  const storageLocation = (
    storAns?.type === 'choice' ? storAns.choice : 'pantry'
  ) as StorageLocation;
  const coldProb = coldAns?.type === 'noul' ? coldAns.noul : 0.5;
  const rawScore = perAns?.type === 'score' ? perAns.score : 0;
  const normalizedPerishability = Math.round((rawScore / (PERISHABILITY_CRITERIA.length - 1)) * 100);
  const topPerLevel =
    perAns?.type === 'score'
      ? Object.entries(perAns.probabilities).sort(([, a], [, b]) => b - a)[0]?.[0]
      : undefined;

  return {
    category,
    categoryConfidence: catAns?.type === 'choice' ? catAns.confidence : 0,
    storageLocation,
    storageConfidence: storAns?.type === 'choice' ? storAns.confidence : 0,
    needsColdChain: coldProb >= 0.6,
    coldChainProbability: coldProb,
    perishabilityScore: normalizedPerishability,
    perishabilityLabel:
      perAns?.type === 'score' && topPerLevel ? perAns.legend[topPerLevel] ?? '' : '',
    modelUsed: DECISION_MODEL,
  };
}

const FIT_CRITERIA = [
  'Poor fit: conflicts with allergies/diet or missing too many core ingredients.',
  'Weak fit: usable only with major extra grocery shopping or excessive time.',
  'Fair fit: achievable with 1-2 pantry swaps or minor extra prep.',
  'Strong fit: aligns well with fridge stock, cooking skill, and time budget.',
  'Ideal kitchen fit: safe, uses current/expiring fridge items cleanly, and fits time and skill.',
];

export async function scoreCookMatchesWithDecision(params: {
  inventory: InventoryItem[];
  preferences: UserPreferences;
  recipes: Recipe[];
}): Promise<{ scores: RecipeDecisionScore[]; modelUsed: string }> {
  const decisionsAi = getDecisionsClient();
  const candidates = params.recipes.slice(0, 12);
  if (candidates.length === 0) {
    return { scores: [], modelUsed: DECISION_MODEL };
  }

  const contextPayload = {
    fridge: params.inventory.map((i) => ({
      name: i.name,
      qty: i.quantity,
      unit: i.unit,
      expirationDate: i.expirationDate ?? null,
    })),
    preferences: {
      allergies: params.preferences.allergies,
      dietaryRestrictions: params.preferences.dietaryRestrictions,
      cookingSkill: params.preferences.cookingSkill,
      preferredCookingTimeMinutes: params.preferences.preferredCookingTime,
      cuisines: params.preferences.cuisines,
    },
    candidateRecipes: candidates.map((r, idx) => ({
      ref: `r_${idx}`,
      title: r.title,
      cuisine: r.cuisine,
      difficulty: r.difficulty,
      totalMinutes: r.prepTime + r.cookTime,
      dietaryTags: r.dietaryTags,
      allergens: r.allergens,
      ingredients: r.ingredients.map((ing) => ing.name),
    })),
  };

  // Batch 3 independent decisions per recipe in one zero-output-token Decisions API call
  const questions: Record<
    string,
    | {
        type: 'noul';
        instructions: string;
        criteria?: { true_description: string; false_description: string };
      }
    | {
        type: 'choice';
        instructions: string;
        criteria: Record<string, string>;
      }
    | {
        type: 'score';
        instructions: string;
        criteria: string[];
      }
  > = {};

  candidates.forEach((r, idx) => {
    const ref = `r_${idx}`;
    questions[`safe_${ref}`] = {
      type: 'noul',
      instructions: `For candidate recipe ${ref} ("${r.title}"), is it completely safe and compliant with all allergies and dietaryRestrictions in preferences?`,
      criteria: {
        true_description: 'Contains zero listed allergens and satisfies dietaryRestrictions.',
        false_description: 'Contains a listed allergen or violates dietaryRestrictions.',
      },
    };
    questions[`fit_${ref}`] = {
      type: 'score',
      instructions: `Rate how well candidate recipe ${ref} ("${r.title}") fits the user's current fridge inventory, expiring items, cookingSkill, and preferredCookingTimeMinutes.`,
      criteria: FIT_CRITERIA,
    };
    questions[`occ_${ref}`] = {
      type: 'choice',
      instructions: `Which cooking occasion best describes candidate recipe ${ref} ("${r.title}")?`,
      criteria: {
        quick_weeknight: 'Ready under ~30 minutes with straightforward steps.',
        meal_prep_batch: 'Scales and reheats well for multi-day meal prep.',
        comfort_dinner: 'Rich, hearty, or slower-simmered centerpiece dinner.',
        light_healthy: 'Vegetable-forward, balanced, or lighter protein dish.',
        other: 'Outside these occasions.',
      },
    };
  });

  const result = await decisionsAi.decisions.create({
    model: DECISION_MODEL,
    input: [{ type: 'text', text: JSON.stringify(contextPayload) }],
    questions,
  });

  if (!result.answers) {
    throw new Error(
      `Decision API returned no answers${
        result.prompt_feedback ? `: ${JSON.stringify(result.prompt_feedback)}` : '.'
      }`,
    );
  }

  const scores: RecipeDecisionScore[] = candidates.map((r, idx) => {
    const ref = `r_${idx}`;
    const safeAns = result.answers?.[`safe_${ref}`];
    const fitAns = result.answers?.[`fit_${ref}`];
    const occAns = result.answers?.[`occ_${ref}`];

    const safetyProbability = safeAns?.type === 'noul' ? safeAns.noul : 0.5;
    const rawFit = fitAns?.type === 'score' ? fitAns.score : 0;
    const fitScore = Math.round((rawFit / (FIT_CRITERIA.length - 1)) * 100);
    const topFitKey =
      fitAns?.type === 'score'
        ? Object.entries(fitAns.probabilities).sort(([, a], [, b]) => b - a)[0]?.[0]
        : undefined;

    return {
      recipeSlug: r.slug,
      fitScore,
      fitConfidence: fitAns?.type === 'score' ? fitAns.confidence : 0,
      fitLabel: fitAns?.type === 'score' && topFitKey ? fitAns.legend[topFitKey] ?? '' : '',
      safetyProbability,
      isAllergyDietSafe: safetyProbability >= 0.7,
      occasion: (occAns?.type === 'choice'
        ? occAns.choice
        : 'other') as RecipeDecisionScore['occasion'],
      occasionConfidence: occAns?.type === 'choice' ? occAns.confidence : 0,
    };
  });

  return { scores, modelUsed: DECISION_MODEL };
}

const STOCK_CRITERIA = [
  'Nearly empty: very few usable cooking ingredients visible.',
  'Light basics: a few staples or single-meal items visible.',
  'Well-stocked: healthy variety of produce, proteins, or staples visible.',
  'Abundant kitchen: densely packed shelves with rich variety.',
];

export async function checkFridgePhotoSafetyWithDecision(params: {
  base64Data: string;
  mimeType: string;
}): Promise<FridgePhotoGateDecision> {
  const decisionsAi = getDecisionsClient();

  const result = await decisionsAi.decisions.create({
    model: DECISION_MODEL,
    input: [
      { type: 'text', text: 'Inspect this uploaded kitchen or refrigerator photograph.\n' },
      {
        type: 'image',
        data: params.base64Data,
        mime_type: params.mimeType,
        resolution: 'low',
      },
    ],
    questions: {
      contains_food: {
        type: 'noul',
        instructions: 'Does this image clearly show edible food or kitchen cooking ingredients?',
        criteria: {
          true_description: 'Food items, produce, groceries, or fridge shelves with ingredients are visible.',
          false_description: 'Non-food object, blank screen, or unidentifiable scene.',
        },
      },
      spoilage_risk: {
        type: 'noul',
        instructions: 'Does the image show obvious visual spoilage such as mold, rot, or severe wilting?',
        criteria: {
          true_description: 'Clear visible mold, decay, or spoilage on food.',
          false_description: 'Food appears normal or packaged with no obvious visible spoilage.',
        },
      },
      stock_level: {
        type: 'score',
        instructions: 'How well-stocked does the photographed fridge or pantry appear?',
        criteria: STOCK_CRITERIA,
      },
    },
  });

  if (!result.answers) {
    throw new Error(
      `Decision API returned no answers${
        result.prompt_feedback ? `: ${JSON.stringify(result.prompt_feedback)}` : '.'
      }`,
    );
  }

  const foodAns = result.answers.contains_food;
  const spoilAns = result.answers.spoilage_risk;
  const stockAns = result.answers.stock_level;

  const containsFoodProb = foodAns?.type === 'noul' ? foodAns.noul : 0.5;
  const spoilProb = spoilAns?.type === 'noul' ? spoilAns.noul : 0.1;
  const rawStock = stockAns?.type === 'score' ? stockAns.score : 0;
  const stockScore = Math.round((rawStock / (STOCK_CRITERIA.length - 1)) * 100);
  const topStockKey =
    stockAns?.type === 'score'
      ? Object.entries(stockAns.probabilities).sort(([, a], [, b]) => b - a)[0]?.[0]
      : undefined;

  return {
    containsFoodProbability: containsFoodProb,
    containsFood: containsFoodProb >= 0.65,
    spoilageRiskProbability: spoilProb,
    spoilageFlagged: spoilProb >= 0.6,
    stockScore,
    stockLabel:
      stockAns?.type === 'score' && topStockKey ? stockAns.legend[topStockKey] ?? '' : '',
    modelUsed: DECISION_MODEL,
  };
}
