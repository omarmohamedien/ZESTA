'use client';

import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { RecipeCard } from '@/components/RecipeCard';
import { useZesta } from '@/components/ZestaProvider';
import { CUISINE_OPTIONS, DIETARY_OPTIONS, DIFFICULTY_LABELS, MEAL_LABELS } from '@/lib/i18n';
import { matchRecipesToInventory } from '@/lib/recipe-engine';

export default function RecipesPage() {
  const { allRecipes, workspace, language, dict } = useZesta();
  const [search, setSearch] = useState('');
  const [cuisine, setCuisine] = useState('all');
  const [mealType, setMealType] = useState('all');
  const [difficulty, setDifficulty] = useState('all');
  const [diet, setDiet] = useState('all');
  const [maxTime, setMaxTime] = useState<number>(0);
  const [sortBy, setSortBy] = useState<'match' | 'time' | 'calories'>('match');
  const [visibleCount, setVisibleCount] = useState(9);

  const matches = useMemo(
    () => matchRecipesToInventory(allRecipes, workspace.inventory, workspace.preferences),
    [allRecipes, workspace.inventory, workspace.preferences],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = matches.filter((m) => {
      const r = m.recipe;
      if (cuisine !== 'all' && r.cuisine.toLowerCase() !== cuisine.toLowerCase()) return false;
      if (mealType !== 'all' && r.mealType !== mealType) return false;
      if (difficulty !== 'all' && r.difficulty !== difficulty) return false;
      if (diet !== 'all' && !r.dietaryTags.includes(diet)) return false;
      if (maxTime > 0 && r.prepTime + r.cookTime > maxTime) return false;
      if (q) {
        const hay = `${r.title} ${r.titleAr} ${r.description} ${r.descriptionAr} ${r.cuisine} ${r.ingredients
          .map((i) => `${i.name} ${i.nameAr}`)
          .join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'time') {
      return [...list].sort(
        (a, b) => a.recipe.prepTime + a.recipe.cookTime - (b.recipe.prepTime + b.recipe.cookTime),
      );
    }
    if (sortBy === 'calories') {
      return [...list].sort((a, b) => a.recipe.nutrition.calories - b.recipe.nutrition.calories);
    }
    return list;
  }, [matches, search, cuisine, mealType, difficulty, diet, maxTime, sortBy]);

  const clearFilters = () => {
    setSearch('');
    setCuisine('all');
    setMealType('all');
    setDifficulty('all');
    setDiet('all');
    setMaxTime(0);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="border-b border-[#E8E3DA] pb-6 dark:border-[#2C2D27]">
        <h1 className="font-display text-3xl font-bold text-[#262722] dark:text-[#F4F1EA]">
          {dict.recipesPage.title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#77766F] dark:text-[#B5B2A8]">
          {dict.recipesPage.subtitle}
        </p>
      </div>

      {/* Filters Toolbar */}
      <div className="mt-6 grid gap-3 rounded-xl border border-[#E8E3DA] bg-[#F1EDE4]/60 p-4 sm:grid-cols-2 lg:grid-cols-6 dark:border-[#2C2D27] dark:bg-[#1C1D19]">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77766F]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={dict.recipesPage.searchPlaceholder}
            aria-label={dict.recipesPage.searchPlaceholder}
            className="min-h-[42px] w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] ps-9 pe-3 text-sm text-[#262722] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]"
          />
        </div>

        <select
          aria-label={dict.recipesPage.allCuisines}
          value={cuisine}
          onChange={(e) => setCuisine(e.target.value)}
          className="min-h-[42px] rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm text-[#262722] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]"
        >
          <option value="all">{dict.recipesPage.allCuisines}</option>
          {CUISINE_OPTIONS.map((c) => (
            <option key={c.value} value={c.value}>
              {language === 'ar' ? c.ar : c.en}
            </option>
          ))}
        </select>

        <select
          aria-label={dict.recipesPage.allMealTypes}
          value={mealType}
          onChange={(e) => setMealType(e.target.value)}
          className="min-h-[42px] rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm text-[#262722] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]"
        >
          <option value="all">{dict.recipesPage.allMealTypes}</option>
          {(['breakfast', 'lunch', 'dinner', 'snack'] as const).map((m) => (
            <option key={m} value={m}>
              {MEAL_LABELS[m][language]}
            </option>
          ))}
        </select>

        <select
          aria-label={dict.recipesPage.allDifficulties}
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
          className="min-h-[42px] rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm text-[#262722] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]"
        >
          <option value="all">{dict.recipesPage.allDifficulties}</option>
          {(['easy', 'medium', 'hard'] as const).map((d) => (
            <option key={d} value={d}>
              {DIFFICULTY_LABELS[d][language]}
            </option>
          ))}
        </select>

        <select
          aria-label={dict.recipesPage.sortBy}
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'match' | 'time' | 'calories')}
          className="min-h-[42px] rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm text-[#262722] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]"
        >
          <option value="match">{dict.recipesPage.sortMatch}</option>
          <option value="time">{dict.recipesPage.sortTime}</option>
          <option value="calories">{dict.recipesPage.sortCalories}</option>
        </select>

        <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-6">
          <select
            aria-label={dict.recipesPage.allDiets}
            value={diet}
            onChange={(e) => setDiet(e.target.value)}
            className="min-h-[38px] rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-xs text-[#262722] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]"
          >
            <option value="all">{dict.recipesPage.allDiets}</option>
            {DIETARY_OPTIONS.map((d) => (
              <option key={d.value} value={d.value}>
                {language === 'ar' ? d.ar : d.en}
              </option>
            ))}
          </select>

          <select
            aria-label={dict.recipesPage.maxTime}
            value={maxTime}
            onChange={(e) => setMaxTime(Number(e.target.value))}
            className="min-h-[38px] rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-xs text-[#262722] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]"
          >
            <option value={0}>{dict.recipesPage.anyTime}</option>
            <option value={20}>≤ 20 {dict.recipe.min}</option>
            <option value={30}>≤ 30 {dict.recipe.min}</option>
            <option value={45}>≤ 45 {dict.recipe.min}</option>
          </select>

          <button
            type="button"
            onClick={clearFilters}
            className="text-xs font-medium text-[#D97757] hover:underline"
          >
            {dict.recipesPage.clearFilters}
          </button>
        </div>
      </div>

      {/* Results Grid */}
      {filtered.length === 0 ? (
        <div className="mt-10 rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-10 text-center dark:border-[#2C2D27] dark:bg-[#1C1D19]">
          <p className="text-sm text-[#77766F] dark:text-[#B5B2A8]">{dict.recipesPage.empty}</p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 rounded-lg bg-[#262722] px-4 py-2 text-xs font-medium text-[#FAF8F3] dark:bg-[#D97757]"
          >
            {dict.recipesPage.clearFilters}
          </button>
        </div>
      ) : (
        <>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.slice(0, visibleCount).map((m) => (
              <RecipeCard key={m.recipe.slug} recipe={m.recipe} match={m} />
            ))}
          </div>

          {visibleCount < filtered.length && (
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + 6)}
                className="min-h-[42px] rounded-lg border border-[#E8E3DA] bg-[#F1EDE4] px-6 py-2 text-sm font-medium text-[#262722] hover:border-[#D97757] dark:border-[#2C2D27] dark:bg-[#23241F] dark:text-[#F4F1EA]"
              >
                {language === 'ar' ? 'عرض المزيد من الوصفات' : 'Load more recipes'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
