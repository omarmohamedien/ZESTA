import type {
  CookingTimer,
  ExpirationAssessment,
  IngredientCategory,
  InventoryItem,
  Recipe,
  RecipeIngredient,
  RecipeMatchResult,
  RecipeNutrition,
  ShoppingListItem,
  SubstitutionSuggestion,
  UserPreferences,
} from './types';

export function normalizeIngredientName(raw: string): string {
  let clean = raw
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ');
  // Normalize common English plurals cleanly for reliable ingredient matching
  const irregular: Record<string, string> = {
    tomatoes: 'tomato',
    potatoes: 'potato',
    onions: 'onion',
    eggs: 'egg',
    cloves: 'garlic',
    chickpeas: 'chickpea',
    lentils: 'lentil',
    mushrooms: 'mushroom',
    lemons: 'lemon',
    chicken: 'chicken',
    'chicken breast': 'chicken',
    'chicken thighs': 'chicken',
    'brown lentils': 'lentil',
    'olive oil': 'olive oil',
    'soy sauce': 'soy sauce',
    'molokhia leaves': 'molokhia',
  };
  if (irregular[clean]) return irregular[clean];
  if (clean.endsWith('ies') && clean.length > 4) {
    clean = `${clean.slice(0, -3)}y`;
  } else if (clean.endsWith('es') && clean.length > 4 && !clean.endsWith('ses')) {
    clean = clean.slice(0, -2);
  } else if (clean.endsWith('s') && clean.length > 3 && !clean.endsWith('ss')) {
    clean = clean.slice(0, -1);
  }
  return irregular[clean] ?? clean;
}

export function assessExpiration(
  expirationDate: string | undefined,
  referenceDateStr?: string,
): ExpirationAssessment {
  if (!expirationDate) {
    return { status: 'no_date', daysRemaining: null };
  }
  const refStr = referenceDateStr ?? new Date().toISOString().slice(0, 10);
  const expTime = Date.parse(`${expirationDate.slice(0, 10)}T00:00:00Z`);
  const refTime = Date.parse(`${refStr.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(expTime) || Number.isNaN(refTime)) {
    return { status: 'no_date', daysRemaining: null };
  }
  const daysRemaining = Math.round((expTime - refTime) / 86_400_000);
  if (daysRemaining < 0) return { status: 'expired', daysRemaining };
  if (daysRemaining === 0) return { status: 'expires_today', daysRemaining };
  if (daysRemaining <= 3) return { status: 'expiring_soon', daysRemaining };
  return { status: 'fresh', daysRemaining };
}

const ALLERGY_KEYWORDS: Record<string, string[]> = {
  peanuts: ['peanut', 'peanuts', 'groundnut'],
  'tree nuts': ['almond', 'walnut', 'cashew', 'pecan', 'pistachio', 'hazelnut', 'pine nut', 'nut'],
  dairy: ['milk', 'cheese', 'parmesan', 'butter', 'cream', 'yogurt', 'feta', 'cheddar', 'dairy'],
  eggs: ['egg', 'eggs', 'mayonnaise'],
  gluten: ['pasta', 'wheat', 'flour', 'bread', 'fettuccine', 'macaroni', 'noodle', 'gluten', 'barley'],
  soy: ['soy', 'soy sauce', 'tofu', 'edamame', 'tamari'],
  fish: ['salmon', 'tuna', 'cod', 'tilapia', 'fish'],
  shellfish: ['shrimp', 'prawn', 'crab', 'lobster', 'shellfish', 'mussel', 'clam'],
  sesame: ['sesame', 'tahini'],
};

export function recipeViolatesAllergy(recipe: Recipe, allergies: string[]): boolean {
  if (!allergies.length) return false;
  const normalizedAllergies = allergies.map((a) => a.trim().toLowerCase()).filter(Boolean);
  const recipeAllergens = recipe.allergens.map((a) => a.trim().toLowerCase());
  const ingredientNames = recipe.ingredients.map((i) => i.name.toLowerCase());
  const textBlob = `${recipe.title} ${recipe.description} ${ingredientNames.join(' ')}`.toLowerCase();

  for (const allergy of normalizedAllergies) {
    if (recipeAllergens.some((ra) => ra.includes(allergy) || allergy.includes(ra))) {
      return true;
    }
    const keywords = ALLERGY_KEYWORDS[allergy] ?? [allergy];
    if (keywords.some((kw) => ingredientNames.some((ing) => ing.includes(kw)) || textBlob.includes(kw))) {
      return true;
    }
  }
  return false;
}

export function recipeViolatesDietary(recipe: Recipe, dietaryRestrictions: string[]): boolean {
  if (!dietaryRestrictions.length) return false;
  const tags = recipe.dietaryTags.map((t) => t.toLowerCase());
  const ingredientsText = recipe.ingredients.map((i) => i.name.toLowerCase()).join(' ');

  for (const rule of dietaryRestrictions.map((r) => r.trim().toLowerCase())) {
    if (rule === 'vegetarian') {
      if (/(chicken|beef|lamb|pork|meat|salmon|fish|shrimp|tuna)/.test(ingredientsText) && !tags.includes('vegetarian')) {
        return true;
      }
    } else if (rule === 'vegan') {
      if (/(chicken|beef|lamb|pork|meat|salmon|fish|egg|milk|cheese|butter|cream|honey|dairy)/.test(ingredientsText) && !tags.includes('vegan')) {
        return true;
      }
    } else if (rule === 'halal') {
      if (/(pork|bacon|ham|wine|beer|alcohol)/.test(ingredientsText)) {
        return true;
      }
    } else if (rule === 'dairy-free') {
      if (recipeViolatesAllergy(recipe, ['dairy']) && !tags.includes('dairy-free')) {
        return true;
      }
    } else if (rule === 'gluten-free') {
      if (recipeViolatesAllergy(recipe, ['gluten']) && !tags.includes('gluten-free')) {
        return true;
      }
    }
  }
  return false;
}

function buildInventoryLookup(inventory: InventoryItem[], referenceDateStr?: string) {
  const availableKeys = new Set<string>();
  const expiringKeys = new Set<string>();

  for (const item of inventory) {
    if (item.quantity <= 0) continue;
    const assessment = assessExpiration(item.expirationDate, referenceDateStr);
    if (assessment.status === 'expired') continue;

    const normalized = normalizeIngredientName(item.name);
    availableKeys.add(normalized);
    if (item.nameAr) {
      availableKeys.add(item.nameAr.trim().toLowerCase());
    }
    if (assessment.status === 'expiring_soon' || assessment.status === 'expires_today') {
      expiringKeys.add(normalized);
    }
  }
  return { availableKeys, expiringKeys };
}

function ingredientMatchesInventory(
  ingredient: RecipeIngredient,
  availableKeys: Set<string>,
): boolean {
  const candidates = [
    normalizeIngredientName(ingredient.name),
    ...(ingredient.aliases ?? []).map(normalizeIngredientName),
  ];
  if (ingredient.nameAr) {
    candidates.push(ingredient.nameAr.trim().toLowerCase());
  }
  for (const c of candidates) {
    if (availableKeys.has(c)) return true;
    for (const key of availableKeys) {
      if (key.includes(c) || c.includes(key)) {
        return true;
      }
    }
  }
  return false;
}

function filterSafeSubstitutions(
  ingredient: RecipeIngredient,
  preferences: UserPreferences,
): SubstitutionSuggestion | null {
  const subs = ingredient.substitutes ?? [];
  if (!subs.length) return null;

  const allergies = preferences.allergies.map((a) => a.toLowerCase());
  const dietary = preferences.dietaryRestrictions.map((d) => d.toLowerCase());

  const safeAlts = subs.filter((sub) => {
    const subLower = sub.name.toLowerCase();
    for (const allergy of allergies) {
      const keywords = ALLERGY_KEYWORDS[allergy] ?? [allergy];
      if (keywords.some((kw) => subLower.includes(kw))) return false;
      if ((sub.allergens ?? []).some((sa) => sa.toLowerCase().includes(allergy))) return false;
    }
    if (dietary.includes('vegan') && /(milk|butter|cheese|egg|honey|chicken|beef)/.test(subLower)) {
      return false;
    }
    if (dietary.includes('dairy-free') && /(milk|butter|cheese|cream|yogurt)/.test(subLower) && !subLower.includes('oat') && !subLower.includes('coconut')) {
      return false;
    }
    return true;
  });

  if (!safeAlts.length) return null;
  return {
    missingIngredient: ingredient.name,
    missingIngredientAr: ingredient.nameAr,
    alternatives: safeAlts.map((s) => ({
      name: s.name,
      nameAr: s.nameAr,
      effect: s.effect,
      effectAr: s.effectAr,
    })),
  };
}

export function matchRecipesToInventory(
  recipes: Recipe[],
  inventory: InventoryItem[],
  preferences: UserPreferences,
  referenceDateStr?: string,
): RecipeMatchResult[] {
  const { availableKeys, expiringKeys } = buildInventoryLookup(inventory, referenceDateStr);
  const preferredCuisines = new Set(preferences.cuisines.map((c) => c.toLowerCase()));
  const disliked = preferences.dislikedIngredients.map((d) => normalizeIngredientName(d));

  const results: RecipeMatchResult[] = [];

  for (const recipe of recipes) {
    // Strict allergy exclusion
    if (recipeViolatesAllergy(recipe, preferences.allergies)) continue;
    // Dietary restriction check
    if (recipeViolatesDietary(recipe, preferences.dietaryRestrictions)) continue;

    let totalWeight = 0;
    let matchedWeight = 0;
    const matchedIngredients: string[] = [];
    const missingIngredients: RecipeIngredient[] = [];
    let missingEssentialCount = 0;
    let usesExpiringCount = 0;

    for (const ing of recipe.ingredients) {
      const weight = ing.essential === false ? 0.5 : 1.0;
      totalWeight += weight;

      const norm = normalizeIngredientName(ing.name);
      if (ingredientMatchesInventory(ing, availableKeys)) {
        matchedWeight += weight;
        matchedIngredients.push(ing.name);
        if (expiringKeys.has(norm)) {
          usesExpiringCount += 1;
        }
      } else {
        missingIngredients.push(ing);
        if (ing.essential !== false) {
          missingEssentialCount += 1;
        }
      }
    }

    const compatibilityPercent =
      totalWeight > 0 ? Math.round((matchedWeight / totalWeight) * 100) : 0;

    let tier: RecipeMatchResult['tier'];
    if (missingEssentialCount === 0 && compatibilityPercent >= 75) {
      tier = 'ready';
    } else if (missingIngredients.length <= 2 && compatibilityPercent >= 45) {
      tier = 'almost';
    } else {
      tier = 'creative';
    }

    const substitutions: SubstitutionSuggestion[] = [];
    for (const missing of missingIngredients) {
      const safe = filterSafeSubstitutions(missing, preferences);
      if (safe) substitutions.push(safe);
    }

    let preferenceBonus = 0;
    if (preferredCuisines.has(recipe.cuisine.toLowerCase())) {
      preferenceBonus += 8;
    }
    if (recipe.prepTime + recipe.cookTime <= preferences.preferredCookingTime) {
      preferenceBonus += 4;
    }
    const hasDisliked = recipe.ingredients.some((i) =>
      disliked.includes(normalizeIngredientName(i.name)),
    );
    if (hasDisliked) {
      preferenceBonus -= 15;
    }

    results.push({
      recipe,
      tier,
      compatibilityPercent,
      matchedIngredients,
      missingEssentialCount,
      missingIngredients,
      usesExpiringCount,
      substitutions,
      preferenceBonus,
    });
  }

  return results.sort((a, b) => {
    const tierOrder = { ready: 0, almost: 1, creative: 2 };
    if (tierOrder[a.tier] !== tierOrder[b.tier]) {
      return tierOrder[a.tier] - tierOrder[b.tier];
    }
    if (b.usesExpiringCount !== a.usesExpiringCount) {
      return b.usesExpiringCount - a.usesExpiringCount;
    }
    if (b.compatibilityPercent !== a.compatibilityPercent) {
      return b.compatibilityPercent - a.compatibilityPercent;
    }
    return b.preferenceBonus - a.preferenceBonus;
  });
}

export function scaleIngredientQuantity(
  quantity: number,
  baseServings: number,
  targetServings: number,
): number {
  if (baseServings <= 0 || targetServings <= 0) return quantity;
  const scaled = (quantity * targetServings) / baseServings;
  return Math.round(scaled * 100) / 100;
}

export function scaleRecipeNutrition(
  nutrition: RecipeNutrition,
  baseServings: number,
  targetServings: number,
): RecipeNutrition {
  if (baseServings <= 0 || targetServings <= 0) return nutrition;
  const factor = targetServings / baseServings;
  return {
    calories: Math.round(nutrition.calories * factor),
    protein: Math.round(nutrition.protein * factor),
    carbs: Math.round(nutrition.carbs * factor),
    fat: Math.round(nutrition.fat * factor),
    fiber: Math.round(nutrition.fiber * factor),
    sugar: Math.round(nutrition.sugar * factor),
    sodium: Math.round(nutrition.sodium * factor),
    isEstimated: nutrition.isEstimated,
  };
}

export function mergeShoppingListItems(
  existing: ShoppingListItem[],
  incoming: Array<{
    ingredientName: string;
    ingredientNameAr?: string;
    quantity: number;
    unit: string;
    category: IngredientCategory;
    sourceRecipeSlug?: string;
  }>,
): ShoppingListItem[] {
  const copy = existing.map((item) => ({ ...item }));

  for (const inc of incoming) {
    const normInc = normalizeIngredientName(inc.ingredientName);
    const unitInc = inc.unit.trim().toLowerCase();
    const matchIdx = copy.findIndex(
      (item) =>
        !item.purchased &&
        normalizeIngredientName(item.ingredientName) === normInc &&
        item.unit.trim().toLowerCase() === unitInc,
    );

    if (matchIdx >= 0) {
      copy[matchIdx].quantity = Math.round((copy[matchIdx].quantity + inc.quantity) * 100) / 100;
    } else {
      copy.push({
        id: `shop-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        ingredientName: inc.ingredientName,
        ingredientNameAr: inc.ingredientNameAr,
        quantity: Math.round(inc.quantity * 100) / 100,
        unit: inc.unit,
        category: inc.category,
        purchased: false,
        sourceRecipeSlug: inc.sourceRecipeSlug,
      });
    }
  }

  return copy;
}

export function selectDailyRecipe(
  recipes: Recipe[],
  inventory: InventoryItem[],
  preferences: UserPreferences,
  localDate: string,
  recentSlugs: string[] = [],
): Recipe {
  const eligible = recipes.filter(
    (r) =>
      !recipeViolatesAllergy(r, preferences.allergies) &&
      !recipeViolatesDietary(r, preferences.dietaryRestrictions),
  );
  const pool = eligible.length ? eligible : recipes;
  const nonRecent = pool.filter((r) => !recentSlugs.includes(r.slug));
  const candidates = nonRecent.length ? nonRecent : pool;

  const matched = matchRecipesToInventory(candidates, inventory, preferences, localDate);
  // Deterministic daily index blended with compatibility so the daily pick stays stable for localDate
  let hash = 0;
  for (let i = 0; i < localDate.length; i++) {
    hash = (hash * 31 + localDate.charCodeAt(i)) >>> 0;
  }
  const topPool = matched.slice(0, Math.min(4, matched.length));
  return topPool[hash % topPool.length]?.recipe ?? candidates[0];
}

export function validateGeneratedRecipe(
  recipe: Recipe,
  preferences: UserPreferences,
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!recipe.title || recipe.title.trim().length < 3) {
    errors.push('Recipe title is missing or too short.');
  }
  if (!recipe.ingredients || recipe.ingredients.length < 2) {
    errors.push('Recipe must include at least 2 ingredients.');
  }
  if (!recipe.instructions || recipe.instructions.length < 2) {
    errors.push('Recipe must include at least 2 cooking steps.');
  }
  if (recipe.servings < 1 || recipe.servings > 24) {
    errors.push('Servings must be between 1 and 24.');
  }
  if (recipe.prepTime < 0 || recipe.cookTime < 0 || recipe.prepTime + recipe.cookTime <= 0 || recipe.prepTime + recipe.cookTime > 600) {
    errors.push('Cooking and prep time must be realistic (> 0 and <= 600 minutes).');
  }
  for (const ing of recipe.ingredients ?? []) {
    if (!ing.name || ing.quantity <= 0 || !ing.unit) {
      errors.push(`Invalid ingredient quantity or unit for "${ing.name || 'unknown'}".`);
    }
  }
  if (recipeViolatesAllergy(recipe, preferences.allergies)) {
    errors.push('Generated recipe violates user allergy restrictions.');
  }
  if (recipeViolatesDietary(recipe, preferences.dietaryRestrictions)) {
    errors.push('Generated recipe conflicts with user dietary restrictions.');
  }

  return { valid: errors.length === 0, errors };
}

export function syncTimersToElapsed(timers: CookingTimer[], nowMs: number): CookingTimer[] {
  return timers.map((timer) => {
    if (!timer.running) return timer;
    const elapsedSec = Math.max(0, Math.floor((nowMs - timer.lastTickAt) / 1000));
    if (elapsedSec === 0) return timer;
    const remainingSeconds = Math.max(0, timer.remainingSeconds - elapsedSec);
    return {
      ...timer,
      remainingSeconds,
      running: remainingSeconds > 0,
      lastTickAt: nowMs,
    };
  });
}
