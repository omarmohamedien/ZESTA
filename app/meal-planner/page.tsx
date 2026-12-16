'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Calendar, ShoppingBasket, Trash2 } from 'lucide-react';
import { useZesta } from '@/components/ZestaProvider';
import { MEAL_LABELS } from '@/lib/i18n';
import { matchRecipesToInventory } from '@/lib/recipe-engine';
import type { MealType } from '@/lib/types';

function getUpcomingWeekDates(): string[] {
  const days: string[] = [];
  const start = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    days.push(`${y}-${m}-${day}`);
  }
  return days;
}

const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export default function MealPlannerPage() {
  const {
    workspace,
    allRecipes,
    language,
    dict,
    setMealPlanSlot,
    removeMealPlanSlot,
    generateWeeklyShoppingList,
  } = useZesta();

  const weekDates = useMemo(() => getUpcomingWeekDates(), []);
  const [pickingSlot, setPickingSlot] = useState<{ date: string; mealType: MealType } | null>(null);
  const [generatedNotice, setGeneratedNotice] = useState<string | null>(null);
  const [draggedRecipeSlug, setDraggedRecipeSlug] = useState<string | null>(null);

  const inventoryAwareMatches = useMemo(
    () => matchRecipesToInventory(allRecipes, workspace.inventory, workspace.preferences),
    [allRecipes, workspace.inventory, workspace.preferences],
  );

  const assignRecipeToSlot = (date: string, mealType: MealType, slug: string) => {
    const recipe = allRecipes.find((r) => r.slug === slug);
    if (!recipe) return;
    setMealPlanSlot({
      planDate: date,
      mealType,
      recipeSlug: recipe.slug,
      recipeTitle: recipe.title,
      recipeTitleAr: recipe.titleAr,
      servings: workspace.preferences.defaultServings || recipe.servings,
    });
    setPickingSlot(null);
  };

  const handleGenerateShopping = () => {
    const count = generateWeeklyShoppingList(weekDates);
    setGeneratedNotice(
      count > 0
        ? `${dict.plannerPage.generatedMsg} (${count})`
        : language === 'ar'
          ? 'جميع مكونات خطتك متوفرة في الثلاجة بالفعل.'
          : 'All planned ingredients are already in your Smart Fridge.',
    );
    window.setTimeout(() => setGeneratedNotice(null), 4000);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4 border-b border-[#E8E3DA] pb-6 sm:flex-row sm:items-end sm:justify-between dark:border-[#2C2D27]">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#262722] dark:text-[#F4F1EA]">
            {dict.plannerPage.title}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#77766F] dark:text-[#B5B2A8]">
            {dict.plannerPage.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={handleGenerateShopping}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#D97757] px-5 py-2.5 text-sm font-semibold text-[#FAF8F3] hover:bg-[#C66647]"
        >
          <ShoppingBasket className="h-4 w-4" />
          <span>{dict.plannerPage.generateShopping}</span>
        </button>
      </div>

      {generatedNotice && (
        <div className="mt-4 flex items-center justify-between rounded-lg border border-[#87916C] bg-[#87916C]/15 px-4 py-3 text-sm font-medium text-[#262722] dark:text-[#F4F1EA]">
          <span>{generatedNotice}</span>
          <Link href="/shopping-list" className="text-xs font-semibold text-[#D97757] underline">
            {dict.nav.shoppingList}
          </Link>
        </div>
      )}

      {/* Draggable Inventory-Aware Palette */}
      <div className="mt-6 rounded-xl border border-[#E8E3DA] bg-[#F1EDE4]/60 p-4 dark:border-[#2C2D27] dark:bg-[#1C1D19]">
        <p className="text-xs text-[#77766F] dark:text-[#B5B2A8]">{dict.plannerPage.dragHint}</p>
        <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
          {inventoryAwareMatches.slice(0, 8).map((m) => (
            <div
              key={m.recipe.slug}
              draggable
              onDragStart={() => setDraggedRecipeSlug(m.recipe.slug)}
              className="shrink-0 cursor-grab rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 py-2 text-xs active:cursor-grabbing dark:border-[#2C2D27] dark:bg-[#262722]"
            >
              <p className="font-semibold text-[#262722] dark:text-[#F4F1EA]">
                {language === 'ar' ? m.recipe.titleAr : m.recipe.title}
              </p>
              <p className="font-mono-tabular text-[#87916C] dark:text-[#A4B084]">
                {m.compatibilityPercent}% {dict.recipe.matchScore}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 7-Day Grid */}
      <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {weekDates.map((dateStr) => {
          const dayLabel = new Date(`${dateStr}T12:00:00`).toLocaleDateString(
            language === 'ar' ? 'ar-EG' : 'en-US',
            { weekday: 'short', month: 'short', day: 'numeric' },
          );
          return (
            <div
              key={dateStr}
              className="rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-4 dark:border-[#2C2D27] dark:bg-[#1C1D19]"
            >
              <div className="flex items-center gap-2 border-b border-[#E8E3DA] pb-2.5 dark:border-[#2C2D27]">
                <Calendar className="h-4 w-4 text-[#D97757]" />
                <h2 className="font-display text-base font-bold text-[#262722] dark:text-[#F4F1EA]">
                  {dayLabel}
                </h2>
              </div>

              <div className="mt-3 space-y-2.5">
                {MEAL_TYPES.map((mealType) => {
                  const slot = workspace.mealPlans.find(
                    (p) => p.planDate === dateStr && p.mealType === mealType,
                  );
                  return (
                    <div
                      key={mealType}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (draggedRecipeSlug) {
                          assignRecipeToSlot(dateStr, mealType, draggedRecipeSlug);
                          setDraggedRecipeSlug(null);
                        }
                      }}
                      className="rounded-lg border border-[#E8E3DA] bg-[#F1EDE4]/40 p-2.5 dark:border-[#2C2D27] dark:bg-[#23241F]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-[#77766F] dark:text-[#B5B2A8]">
                          {MEAL_LABELS[mealType][language]}
                        </span>
                        {slot && (
                          <button
                            type="button"
                            aria-label={`${dict.plannerPage.clearSlot} ${dateStr} ${mealType}`}
                            onClick={() => removeMealPlanSlot(dateStr, mealType)}
                            className="text-[#B54632] hover:opacity-80"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      {slot ? (
                        <div className="mt-1.5">
                          <Link
                            href={`/recipes/${slot.recipeSlug}`}
                            className="block text-xs font-semibold text-[#262722] hover:text-[#D97757] dark:text-[#F4F1EA]"
                          >
                            {language === 'ar'
                              ? slot.recipeTitleAr || slot.recipeTitle
                              : slot.recipeTitle}
                          </Link>
                          <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#77766F]">
                            <span>
                              {slot.servings} {dict.recipe.servings}
                            </span>
                            <button
                              type="button"
                              onClick={() => setPickingSlot({ date: dateStr, mealType })}
                              className="text-[#D97757] hover:underline"
                            >
                              {language === 'ar' ? 'تغيير' : 'Replace'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPickingSlot({ date: dateStr, mealType })}
                          className="mt-1.5 w-full rounded border border-dashed border-[#E8E3DA] py-1.5 text-xs font-medium text-[#77766F] hover:border-[#D97757] hover:text-[#D97757] dark:border-[#2C2D27]"
                        >
                          + {dict.plannerPage.assignRecipe}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Recipe Picker Modal */}
      {pickingSlot && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={dict.plannerPage.chooseRecipe}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-h-[80vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-6 shadow-xl dark:border-[#2C2D27] dark:bg-[#1C1D19]">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                {dict.plannerPage.chooseRecipe} · {MEAL_LABELS[pickingSlot.mealType][language]}
              </h3>
              <button
                type="button"
                onClick={() => setPickingSlot(null)}
                className="text-xs font-medium underline"
              >
                {dict.common.close}
              </button>
            </div>

            <div className="mt-4 divide-y divide-[#E8E3DA] dark:divide-[#2C2D27]">
              {inventoryAwareMatches.map((m) => (
                <button
                  key={m.recipe.slug}
                  type="button"
                  onClick={() =>
                    assignRecipeToSlot(pickingSlot.date, pickingSlot.mealType, m.recipe.slug)
                  }
                  className="flex w-full items-center justify-between py-3 text-start hover:bg-[#F1EDE4]/60 dark:hover:bg-[#23241F]"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#262722] dark:text-[#F4F1EA]">
                      {language === 'ar' ? m.recipe.titleAr : m.recipe.title}
                    </p>
                    <p className="text-xs text-[#77766F]">
                      {language === 'ar' ? m.recipe.cuisineAr : m.recipe.cuisine}
                    </p>
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold text-[#87916C]">
                    {m.compatibilityPercent}%
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
