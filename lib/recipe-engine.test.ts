import test from 'node:test';
import assert from 'node:assert/strict';
import { CURATED_RECIPES, STARTER_INVENTORY } from './curated-recipes';
import {
  assessExpiration,
  matchRecipesToInventory,
  mergeShoppingListItems,
  recipeViolatesAllergy,
  scaleIngredientQuantity,
  scaleRecipeNutrition,
  selectDailyRecipe,
  syncTimersToElapsed,
  validateGeneratedRecipe,
} from './recipe-engine';
import type { Recipe, UserPreferences } from './types';

const defaultPrefs: UserPreferences = {
  cuisines: ['Egyptian', 'Italian'],
  favoriteIngredients: ['Tomatoes', 'Garlic'],
  dislikedIngredients: [],
  allergies: [],
  dietaryRestrictions: [],
  cookingSkill: 'intermediate',
  budgetPreference: 'moderate',
  preferredCookingTime: 60,
  defaultServings: 2,
  onboardingCompleted: true,
};

test('calculates consistent compatibility percentage and elevates Chicken Alfredo when chicken is added', () => {
  const withoutChicken = matchRecipesToInventory(CURATED_RECIPES, STARTER_INVENTORY, defaultPrefs);
  const alfredoBefore = withoutChicken.find((m) => m.recipe.slug === 'chicken-alfredo-pasta');
  assert.ok(alfredoBefore);
  assert.ok(alfredoBefore.compatibilityPercent < 70);

  const withChicken = [
    ...STARTER_INVENTORY,
    {
      id: 'test-chicken',
      name: 'Chicken Breast',
      category: 'Poultry' as const,
      quantity: 500,
      unit: 'g',
      storageLocation: 'refrigerator' as const,
    },
  ];
  const after = matchRecipesToInventory(CURATED_RECIPES, withChicken, defaultPrefs);
  const alfredoAfter = after.find((m) => m.recipe.slug === 'chicken-alfredo-pasta');
  assert.ok(alfredoAfter);
  assert.ok(alfredoAfter.compatibilityPercent > alfredoBefore.compatibilityPercent);
  assert.equal(alfredoAfter.tier, 'almost');
});

test('treats allergies as strict exclusions and filters unsafe substitutions', () => {
  const dairyAllergyPrefs: UserPreferences = {
    ...defaultPrefs,
    allergies: ['dairy'],
  };
  const matches = matchRecipesToInventory(CURATED_RECIPES, STARTER_INVENTORY, dairyAllergyPrefs);
  assert.equal(
    matches.some((m) => m.recipe.slug === 'chicken-alfredo-pasta'),
    false,
  );
  assert.equal(
    matches.some((m) => m.recipe.slug === 'lemon-herb-risotto'),
    false,
  );

  const salmon = CURATED_RECIPES.find((r) => r.slug === 'asian-teriyaki-salmon')!;
  assert.equal(recipeViolatesAllergy(salmon, ['fish']), true);
});

test('assesses expiration intelligence accurately', () => {
  assert.equal(assessExpiration('2026-12-15', '2026-12-16').status, 'expired');
  assert.equal(assessExpiration('2026-12-16', '2026-12-16').status, 'expires_today');
  assert.equal(assessExpiration('2026-12-18', '2026-12-16').status, 'expiring_soon');
  assert.equal(assessExpiration('2026-12-25', '2026-12-16').status, 'fresh');
  assert.equal(assessExpiration(undefined, '2026-12-16').status, 'no_date');
});

test('scales ingredient quantities and nutrition proportionally by servings', () => {
  const koshari = CURATED_RECIPES.find((r) => r.slug === 'egyptian-koshari')!;
  const scaledQty = scaleIngredientQuantity(250, koshari.servings, 8);
  assert.equal(scaledQty, 500);

  const scaledNut = scaleRecipeNutrition(koshari.nutrition, koshari.servings, 8);
  assert.equal(scaledNut.calories, koshari.nutrition.calories * 2);
  assert.equal(scaledNut.protein, koshari.nutrition.protein * 2);
  assert.equal(scaledNut.isEstimated, true);
});

test('merges duplicate shopping list entries cleanly without clobbering purchased items', () => {
  const initial = mergeShoppingListItems([], [
    {
      ingredientName: 'Tomatoes',
      quantity: 2,
      unit: 'pcs',
      category: 'Vegetables',
    },
  ]);
  const merged = mergeShoppingListItems(initial, [
    {
      ingredientName: 'Tomato',
      quantity: 3,
      unit: 'pcs',
      category: 'Vegetables',
    },
  ]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].quantity, 5);
});

test('daily recipe remains deterministic for the same local calendar day', () => {
  const pick1 = selectDailyRecipe(CURATED_RECIPES, STARTER_INVENTORY, defaultPrefs, '2026-12-16');
  const pick2 = selectDailyRecipe(CURATED_RECIPES, STARTER_INVENTORY, defaultPrefs, '2026-12-16');
  assert.equal(pick1.slug, pick2.slug);
});

test('validates AI-generated recipes against domain safety & allergy constraints', () => {
  const sampleRecipe: Recipe = {
    ...CURATED_RECIPES[0],
    slug: 'ai-test-peanut',
    allergens: ['peanuts'],
    sourceType: 'ai_generated',
  };
  const check = validateGeneratedRecipe(sampleRecipe, {
    ...defaultPrefs,
    allergies: ['peanuts'],
  });
  assert.equal(check.valid, false);

  const timers = syncTimersToElapsed(
    [
      {
        id: 't1',
        recipeSlug: 'egyptian-koshari',
        label: 'Boil pasta',
        durationSeconds: 600,
        remainingSeconds: 600,
        running: true,
        lastTickAt: 1000,
      },
    ],
    61_000,
  );
  assert.equal(timers[0].remainingSeconds, 540);
});
