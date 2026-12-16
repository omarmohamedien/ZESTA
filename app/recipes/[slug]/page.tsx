'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Check,
  ChefHat,
  Heart,
  Minus,
  Plus,
  Share2,
  ShoppingBasket,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { RecipeArtwork } from '@/components/RecipeArtwork';
import { useZesta } from '@/components/ZestaProvider';
import { DIFFICULTY_LABELS } from '@/lib/i18n';
import {
  matchRecipesToInventory,
  scaleIngredientQuantity,
  scaleRecipeNutrition,
} from '@/lib/recipe-engine';

export default function RecipeDetailsPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug ?? '';
  const {
    allRecipes,
    workspace,
    language,
    dict,
    toggleFavorite,
    addMissingToShoppingList,
    recordFeedback,
  } = useZesta();

  const recipe = useMemo(() => allRecipes.find((r) => r.slug === slug), [allRecipes, slug]);
  const [customServings, setCustomServings] = useState<{ slug: string; value: number } | null>(null);
  const servings =
    customServings && customServings.slug === slug
      ? customServings.value
      : (recipe?.servings ?? 2);
  const [copied, setCopied] = useState(false);
  const [addedToShop, setAddedToShop] = useState(false);
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);

  const matchResult = useMemo(() => {
    if (!recipe) return null;
    const all = matchRecipesToInventory([recipe], workspace.inventory, workspace.preferences);
    return all[0] ?? null;
  }, [recipe, workspace.inventory, workspace.preferences]);

  if (!recipe) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6">
        <h1 className="font-display text-2xl font-bold text-[#262722] dark:text-[#F4F1EA]">
          {language === 'ar' ? 'الوصفة غير موجودة' : 'Recipe not found'}
        </h1>
        <Link
          href="/recipes"
          className="mt-4 inline-flex rounded-lg bg-[#262722] px-4 py-2 text-sm font-medium text-[#FAF8F3] dark:bg-[#D97757]"
        >
          {dict.home.viewAllRecipes}
        </Link>
      </div>
    );
  }

  const title = language === 'ar' ? recipe.titleAr || recipe.title : recipe.title;
  const desc = language === 'ar' ? recipe.descriptionAr || recipe.description : recipe.description;
  const cuisine = language === 'ar' ? recipe.cuisineAr || recipe.cuisine : recipe.cuisine;
  const isFav = workspace.favorites.includes(recipe.slug);
  const scaledNutrition = scaleRecipeNutrition(recipe.nutrition, recipe.servings, servings);
  const missingNamesSet = new Set((matchResult?.missingIngredients ?? []).map((i) => i.name));

  const handleAddMissing = () => {
    const missing = matchResult?.missingIngredients ?? [];
    if (!missing.length) return;
    addMissingToShoppingList(
      missing.map((ing) => ({
        ingredientName: ing.name,
        ingredientNameAr: ing.nameAr,
        quantity: scaleIngredientQuantity(ing.quantity, recipe.servings, servings),
        unit: ing.unit,
        category: ing.category,
        sourceRecipeSlug: recipe.slug,
      })),
    );
    setAddedToShop(true);
    window.setTimeout(() => setAddedToShop(false), 2500);
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      {/* Top Overview Grid */}
      <div className="grid items-stretch gap-8 lg:grid-cols-12">
        <div className="overflow-hidden rounded-xl border border-[#E8E3DA] lg:col-span-6 dark:border-[#2C2D27]">
          <RecipeArtwork
            imageUrl={recipe.imageUrl}
            title={title}
            cuisine={cuisine}
            calories={scaledNutrition.calories}
            totalMinutes={recipe.prepTime + recipe.cookTime}
            className="h-full min-h-[300px] aspect-[4/3] lg:aspect-auto"
          />
        </div>

        <div className="flex flex-col justify-between lg:col-span-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#77766F] dark:text-[#B5B2A8]">
              <span>{cuisine}</span>
              <span aria-hidden="true">·</span>
              <span>{recipe.sourceType === 'ai_generated' ? dict.recipe.aiGeneratedLabel : dict.recipe.curatedLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{DIFFICULTY_LABELS[recipe.difficulty][language]}</span>
              {matchResult && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular font-semibold text-[#87916C] dark:text-[#A4B084]">
                    {matchResult.compatibilityPercent}% {dict.recipe.matchScore}
                  </span>
                </>
              )}
            </div>

            <h1 className="font-display mt-3 text-3xl font-bold leading-tight text-[#262722] sm:text-4xl dark:text-[#F4F1EA]">
              {title}
            </h1>

            <p className="mt-3 text-base leading-relaxed text-[#77766F] dark:text-[#B5B2A8]">
              {desc}
            </p>

            {/* Timing & Serving Scaler */}
            <div className="mt-6 grid grid-cols-2 gap-4 rounded-xl border border-[#E8E3DA] bg-[#F1EDE4]/70 p-4 sm:grid-cols-4 dark:border-[#2C2D27] dark:bg-[#1C1D19]">
              <div>
                <p className="text-xs text-[#77766F] dark:text-[#B5B2A8]">{dict.recipe.prep}</p>
                <p className="font-mono-tabular mt-0.5 text-base font-semibold text-[#262722] dark:text-[#F4F1EA]">
                  {recipe.prepTime} {dict.recipe.min}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#77766F] dark:text-[#B5B2A8]">{dict.recipe.cook}</p>
                <p className="font-mono-tabular mt-0.5 text-base font-semibold text-[#262722] dark:text-[#F4F1EA]">
                  {recipe.cookTime} {dict.recipe.min}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#77766F] dark:text-[#B5B2A8]">{dict.recipe.total}</p>
                <p className="font-mono-tabular mt-0.5 text-base font-semibold text-[#262722] dark:text-[#F4F1EA]">
                  {recipe.prepTime + recipe.cookTime} {dict.recipe.min}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#77766F] dark:text-[#B5B2A8]">{dict.recipe.servings}</p>
                <div className="mt-0.5 flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease servings"
                    onClick={() =>
                      setCustomServings({ slug, value: Math.max(1, servings - 1) })
                    }
                    className="flex h-7 w-7 items-center justify-center rounded border border-[#E8E3DA] bg-[#FAF8F3] text-[#262722] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span data-testid="serving-count" className="font-mono-tabular text-base font-semibold">
                    {servings}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase servings"
                    onClick={() =>
                      setCustomServings({ slug, value: Math.min(20, servings + 1) })
                    }
                    className="flex h-7 w-7 items-center justify-center rounded border border-[#E8E3DA] bg-[#FAF8F3] text-[#262722] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href={`/cooking/${recipe.slug}`}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#D97757] px-5 py-2.5 text-sm font-semibold text-[#FAF8F3] hover:bg-[#C66647]"
            >
              <ChefHat className="h-4 w-4" />
              <span>{dict.recipe.startCooking}</span>
            </Link>

            <button
              type="button"
              onClick={() => toggleFavorite(recipe.slug)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-4 py-2.5 text-sm font-medium text-[#262722] hover:border-[#D97757] dark:border-[#2C2D27] dark:bg-[#1C1D19] dark:text-[#F4F1EA]"
            >
              <Heart className={`h-4 w-4 ${isFav ? 'fill-[#D97757] text-[#D97757]' : ''}`} />
              <span>{isFav ? dict.recipe.favorited : dict.recipe.favorite}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-4 py-2.5 text-sm font-medium text-[#262722] hover:border-[#D97757] dark:border-[#2C2D27] dark:bg-[#1C1D19] dark:text-[#F4F1EA]"
            >
              {copied ? <Check className="h-4 w-4 text-[#87916C]" /> : <Share2 className="h-4 w-4" />}
              <span>{copied ? dict.recipe.copied : dict.recipe.share}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Ingredients + Nutrition */}
      <div className="mt-12 grid gap-8 lg:grid-cols-12">
        {/* Ingredients & Substitutions */}
        <div className="lg:col-span-5">
          <div className="rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-6 dark:border-[#2C2D27] dark:bg-[#1C1D19]">
            <h2 className="font-display text-xl font-bold text-[#262722] dark:text-[#F4F1EA]">
              {dict.recipe.ingredients}
            </h2>

            <ul className="mt-4 divide-y divide-[#E8E3DA] dark:divide-[#2C2D27]">
              {recipe.ingredients.map((ing) => {
                const isMissing = missingNamesSet.has(ing.name);
                const qty = scaleIngredientQuantity(ing.quantity, recipe.servings, servings);
                return (
                  <li key={ing.name} className="flex items-center justify-between py-3 text-sm">
                    <div>
                      <span className="font-medium text-[#262722] dark:text-[#F4F1EA]">
                        {language === 'ar' ? ing.nameAr : ing.name}
                      </span>
                      <span
                        className={`ms-2 text-xs ${
                          isMissing ? 'text-[#D97757]' : 'text-[#87916C] dark:text-[#A4B084]'
                        }`}
                      >
                        · {isMissing ? dict.recipe.missing : dict.recipe.available}
                      </span>
                    </div>
                    <span className="font-mono-tabular font-medium text-[#262722] dark:text-[#F4F1EA]">
                      {qty} {language === 'ar' ? ing.unitAr : ing.unit}
                    </span>
                  </li>
                );
              })}
            </ul>

            {matchResult && matchResult.missingIngredients.length > 0 && (
              <button
                type="button"
                onClick={handleAddMissing}
                className="mt-5 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-[#E8E3DA] bg-[#F1EDE4] px-4 py-2 text-sm font-medium text-[#262722] hover:border-[#D97757] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]"
              >
                <ShoppingBasket className="h-4 w-4 text-[#D97757]" />
                <span>{addedToShop ? dict.recipe.addedToList : dict.recipe.addMissingToList}</span>
              </button>
            )}
          </div>

          {matchResult && matchResult.substitutions.length > 0 && (
            <div className="mt-6 rounded-xl border border-[#E8E3DA] bg-[#F1EDE4]/60 p-6 dark:border-[#2C2D27] dark:bg-[#1C1D19]">
              <h3 className="font-display text-lg font-semibold text-[#262722] dark:text-[#F4F1EA]">
                {dict.recipe.substitutions}
              </h3>
              <div className="mt-4 space-y-4">
                {matchResult.substitutions.map((sub) => (
                  <div key={sub.missingIngredient} className="border-t border-[#E8E3DA] pt-3 first:border-t-0 first:pt-0 dark:border-[#2C2D27]">
                    <p className="text-xs font-semibold text-[#D97757]">
                      {dict.recipe.missing}:{' '}
                      {language === 'ar' ? sub.missingIngredientAr : sub.missingIngredient}
                    </p>
                    {sub.alternatives.map((alt) => (
                      <div key={alt.name} className="mt-1.5 text-sm">
                        <p className="font-medium text-[#262722] dark:text-[#F4F1EA]">
                          {language === 'ar' ? alt.nameAr : alt.name}
                        </p>
                        <p className="text-xs text-[#77766F] dark:text-[#B5B2A8]">
                          {language === 'ar' ? alt.effectAr : alt.effect}
                        </p>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Scaled Nutrition */}
          <div className="mt-6 rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-6 dark:border-[#2C2D27] dark:bg-[#1C1D19]">
            <div className="flex items-baseline justify-between">
              <h3 className="font-display text-lg font-semibold text-[#262722] dark:text-[#F4F1EA]">
                {dict.recipe.nutritionTitle}
              </h3>
              <span className="text-xs text-[#77766F] dark:text-[#B5B2A8]">
                {servings} {dict.recipe.servings}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
              {[
                { label: language === 'ar' ? 'سعرات' : 'Calories', value: `${scaledNutrition.calories} kcal` },
                { label: language === 'ar' ? 'بروتين' : 'Protein', value: `${scaledNutrition.protein} g` },
                { label: language === 'ar' ? 'كربوهيدرات' : 'Carbs', value: `${scaledNutrition.carbs} g` },
                { label: language === 'ar' ? 'دهون' : 'Fat', value: `${scaledNutrition.fat} g` },
                { label: language === 'ar' ? 'ألياف' : 'Fiber', value: `${scaledNutrition.fiber} g` },
                { label: language === 'ar' ? 'سكر' : 'Sugar', value: `${scaledNutrition.sugar} g` },
                { label: language === 'ar' ? 'صوديوم' : 'Sodium', value: `${scaledNutrition.sodium} mg` },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-lg border border-[#E8E3DA] bg-[#F1EDE4]/50 p-3 dark:border-[#2C2D27] dark:bg-[#23241F]"
                >
                  <p className="text-xs text-[#77766F] dark:text-[#B5B2A8]">{stat.label}</p>
                  <p data-testid={`nutrition-${stat.label.toLowerCase()}`} className="font-mono-tabular mt-1 text-sm font-semibold text-[#262722] dark:text-[#F4F1EA]">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>

            <p className="mt-3 text-xs text-[#77766F] dark:text-[#B5B2A8]">
              {dict.recipe.nutritionDisclaimer}
            </p>
          </div>
        </div>

        {/* Instructions & Feedback */}
        <div className="lg:col-span-7">
          <div className="rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-6 sm:p-8 dark:border-[#2C2D27] dark:bg-[#1C1D19]">
            <h2 className="font-display text-xl font-bold text-[#262722] dark:text-[#F4F1EA]">
              {dict.recipe.instructions}
            </h2>

            <ol className="mt-6 space-y-6">
              {recipe.instructions.map((step) => (
                <li
                  key={step.stepNumber}
                  className="border-b border-[#E8E3DA] pb-6 last:border-b-0 last:pb-0 dark:border-[#2C2D27]"
                >
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="font-display text-lg font-semibold text-[#262722] dark:text-[#F4F1EA]">
                      <span className="font-mono-tabular me-2 text-sm text-[#D97757]">
                        {String(step.stepNumber).padStart(2, '0')}.
                      </span>
                      {language === 'ar' ? step.titleAr : step.title}
                    </h3>
                    <span className="font-mono-tabular shrink-0 text-xs text-[#77766F] dark:text-[#B5B2A8]">
                      {step.durationMinutes} {dict.recipe.min}
                    </span>
                  </div>

                  <p className="mt-2 text-sm leading-relaxed text-[#262722]/90 dark:text-[#F4F1EA]/90">
                    {language === 'ar' ? step.instructionAr : step.instruction}
                  </p>

                  {step.tip && (
                    <p className="mt-2 text-xs text-[#87916C] dark:text-[#A4B084]">
                      {language === 'ar' ? step.tipAr || step.tip : step.tip}
                    </p>
                  )}
                </li>
              ))}
            </ol>

            {recipe.foodSafetyNotes && (
              <div className="mt-6 rounded-lg border border-[#87916C]/40 bg-[#F1EDE4]/60 p-4 text-xs text-[#262722] dark:bg-[#23241F] dark:text-[#F4F1EA]">
                <span className="font-semibold">{dict.recipe.foodSafety}: </span>
                {language === 'ar' ? recipe.foodSafetyNotesAr || recipe.foodSafetyNotes : recipe.foodSafetyNotes}
              </div>
            )}

            {/* Taste Learning Feedback */}
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#E8E3DA] pt-6 dark:border-[#2C2D27]">
              <p className="text-sm font-medium text-[#262722] dark:text-[#F4F1EA]">
                {feedbackNotice ?? dict.recipe.ratePrompt}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    recordFeedback({ recipeSlug: recipe.slug, feedbackType: 'cooked', rating: 5 });
                    setFeedbackNotice(language === 'ar' ? 'شكراً! تم تسجيل الطهي.' : 'Recorded as cooked.');
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E8E3DA] px-3 py-1.5 text-xs font-medium hover:border-[#87916C] dark:border-[#2C2D27]"
                >
                  <Check className="h-3.5 w-3.5 text-[#87916C]" />
                  <span>{dict.recipe.markCooked}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    recordFeedback({ recipeSlug: recipe.slug, feedbackType: 'liked', rating: 5 });
                    setFeedbackNotice(language === 'ar' ? 'تم حفظ تقييمك الإيجابي.' : 'Saved positive feedback.');
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E8E3DA] px-3 py-1.5 text-xs font-medium hover:border-[#87916C] dark:border-[#2C2D27]"
                >
                  <ThumbsUp className="h-3.5 w-3.5 text-[#87916C]" />
                  <span>{dict.recipe.like}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    recordFeedback({ recipeSlug: recipe.slug, feedbackType: 'disliked', rating: 1 });
                    setFeedbackNotice(language === 'ar' ? 'سنتجنب اقتراح أطباق مشابهة.' : 'Noted for future suggestions.');
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E8E3DA] px-3 py-1.5 text-xs font-medium hover:border-[#D97757] dark:border-[#2C2D27]"
                >
                  <ThumbsDown className="h-3.5 w-3.5 text-[#D97757]" />
                  <span>{dict.recipe.dislike}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
