'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ListChecks, Sparkles } from 'lucide-react';
import { RecipeCard } from '@/components/RecipeCard';
import { useZesta } from '@/components/ZestaProvider';
import { authFetch } from '@/lib/firebase';
import { matchRecipesToInventory } from '@/lib/recipe-engine';
import type { Recipe, RecipeDecisionScore } from '@/lib/types';

export default function CookWithIngredientsPage() {
  const { workspace, allRecipes, language, dict, addGeneratedRecipe } = useZesta();
  const [craving, setCraving] = useState('');
  const [genLoading, setGenLoading] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [latestGenerated, setLatestGenerated] = useState<Recipe | null>(null);

  const [decisionLoading, setDecisionLoading] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [decisionMap, setDecisionMap] = useState<Record<string, RecipeDecisionScore>>({});
  const [sortByDecision, setSortByDecision] = useState(false);

  const matches = useMemo(
    () => matchRecipesToInventory(allRecipes, workspace.inventory, workspace.preferences),
    [allRecipes, workspace.inventory, workspace.preferences],
  );

  const sortedByDecision = useMemo(() => {
    if (!sortByDecision || Object.keys(decisionMap).length === 0) return matches;
    return [...matches].sort((a, b) => {
      const sa = decisionMap[a.recipe.slug];
      const sb = decisionMap[b.recipe.slug];
      const scoreA = sa ? (sa.isAllergyDietSafe ? sa.fitScore : sa.fitScore - 100) : -1;
      const scoreB = sb ? (sb.isAllergyDietSafe ? sb.fitScore : sb.fitScore - 100) : -1;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return b.compatibilityPercent - a.compatibilityPercent;
    });
  }, [matches, sortByDecision, decisionMap]);

  const ready = sortedByDecision.filter((m) => m.tier === 'ready');
  const almost = sortedByDecision.filter((m) => m.tier === 'almost');
  const creative = sortedByDecision.filter((m) => m.tier === 'creative');

  const handleScoreWithDecision = async () => {
    if (decisionLoading || matches.length === 0) return;
    setDecisionLoading(true);
    setDecisionError(null);
    try {
      const res = await authFetch('/api/ai/decision', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'score_recipes',
          inventory: workspace.inventory,
          preferences: workspace.preferences,
          recipes: matches.slice(0, 12).map((m) => m.recipe),
        }),
      });
      const data = (await res.json()) as { scores?: RecipeDecisionScore[]; error?: string };
      if (!res.ok || !data.scores) {
        throw new Error(data.error || 'Decision scoring unavailable.');
      }
      const next: Record<string, RecipeDecisionScore> = {};
      for (const s of data.scores) {
        next[s.recipeSlug] = s;
      }
      setDecisionMap(next);
      setSortByDecision(true);
    } catch (err) {
      setDecisionError(err instanceof Error ? err.message : 'Decision scoring failed.');
    } finally {
      setDecisionLoading(false);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenLoading(true);
    setGenError(null);
    try {
      const res = await authFetch('/api/ai/generate-recipe', {
        method: 'POST',
        body: JSON.stringify({
          craving: craving.trim() || undefined,
          language,
          inventory: workspace.inventory,
          preferences: workspace.preferences,
        }),
      });
      const data = (await res.json()) as { recipe?: Recipe; error?: string };
      if (!res.ok || !data.recipe) {
        throw new Error(data.error || 'Could not generate recipe.');
      }
      addGeneratedRecipe(data.recipe);
      setLatestGenerated(data.recipe);
      setCraving('');
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Recipe generation unavailable.');
    } finally {
      setGenLoading(false);
    }
  };

  const hasScores = Object.keys(decisionMap).length > 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="border-b border-[#E8E3DA] pb-6 dark:border-[#2C2D27]">
        <h1 className="font-display text-3xl font-bold text-[#262722] dark:text-[#F4F1EA]">
          {dict.cookPage.title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#77766F] dark:text-[#B5B2A8]">
          {dict.cookPage.subtitle}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-[#77766F] dark:text-[#B5B2A8]">
          <span className="font-semibold text-[#262722] dark:text-[#F4F1EA]">
            {dict.cookPage.availableChipsLabel}:
          </span>
          <span>
            {workspace.inventory.length > 0
              ? workspace.inventory.map((i) => (language === 'ar' ? i.nameAr || i.name : i.name)).join(' · ')
              : dict.fridgePage.empty}
          </span>
          <Link href="/fridge" className="font-medium text-[#D97757] hover:underline">
            ({dict.home.openFridge})
          </Link>
        </div>
      </div>

      {/* Custom AI Recipe Generator */}
      <form
        onSubmit={handleGenerate}
        className="mt-8 rounded-xl border border-[#E8E3DA] bg-[#F1EDE4]/70 p-6 dark:border-[#2C2D27] dark:bg-[#1C1D19]"
      >
        <h2 className="font-display text-xl font-semibold text-[#262722] dark:text-[#F4F1EA]">
          {dict.cookPage.aiGenerateTitle}
        </h2>
        <p className="mt-1 text-sm text-[#77766F] dark:text-[#B5B2A8]">
          {dict.cookPage.aiGenerateDesc}
        </p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={craving}
            onChange={(e) => setCraving(e.target.value)}
            placeholder={dict.cookPage.aiPromptPlaceholder}
            aria-label={dict.cookPage.aiPromptPlaceholder}
            className="min-h-[44px] flex-1 rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-4 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
          />
          <button
            type="submit"
            disabled={genLoading}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#D97757] px-5 py-2.5 text-sm font-semibold text-[#FAF8F3] hover:bg-[#C66647] disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" />
            <span>{genLoading ? dict.cookPage.generating : dict.cookPage.aiGenerateBtn}</span>
          </button>
        </div>

        {genError && (
          <p className="mt-3 rounded-lg border border-[#B54632]/40 bg-[#B54632]/10 px-3 py-2 text-xs text-[#B54632]">
            {genError}
          </p>
        )}

        {latestGenerated && (
          <div className="mt-6 border-t border-[#E8E3DA] pt-5 dark:border-[#2C2D27]">
            <RecipeCard recipe={latestGenerated} />
          </div>
        )}
      </form>

      {/* Decision AI Scoring & Ranking Bar */}
      <div className="mt-6 flex flex-col gap-3 rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#2C2D27] dark:bg-[#1C1D19]">
        <div>
          <p className="text-sm font-semibold text-[#262722] dark:text-[#F4F1EA]">
            {dict.cookPage.decisionBarTitle}
          </p>
          {decisionError && (
            <p className="mt-1 text-xs text-[#B54632]">{decisionError}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasScores && (
            <button
              type="button"
              onClick={() => setSortByDecision((v) => !v)}
              className="min-h-[40px] rounded-lg border border-[#E8E3DA] px-3.5 py-2 text-xs font-medium text-[#262722] hover:border-[#D97757] dark:border-[#2C2D27] dark:text-[#F4F1EA]"
            >
              {sortByDecision ? dict.cookPage.sortDecisionBtn : dict.cookPage.sortFridgeBtn}
            </button>
          )}
          <button
            type="button"
            disabled={decisionLoading || matches.length === 0}
            onClick={handleScoreWithDecision}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#262722] px-4 py-2 text-xs font-semibold text-[#FAF8F3] hover:bg-[#3A3B34] disabled:opacity-60 dark:bg-[#D97757] dark:hover:bg-[#C66647]"
          >
            <ListChecks className="h-4 w-4" />
            <span>
              {decisionLoading ? dict.cookPage.decisionScoring : dict.cookPage.decisionScoreBtn}
            </span>
          </button>
        </div>
      </div>

      {/* Tier 1: Ready to Cook */}
      <section className="mt-10">
        <h2 className="font-display text-2xl font-bold text-[#262722] dark:text-[#F4F1EA]">
          {dict.cookPage.readyTitle} ({ready.length})
        </h2>
        <p className="mt-1 text-sm text-[#77766F] dark:text-[#B5B2A8]">{dict.cookPage.readyDesc}</p>
        <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {ready.map((m) => (
            <RecipeCard
              key={m.recipe.slug}
              recipe={m.recipe}
              match={m}
              decisionScore={decisionMap[m.recipe.slug]}
            />
          ))}
        </div>
      </section>

      {/* Tier 2: Almost Ready with Substitutions */}
      <section className="mt-12">
        <h2 className="font-display text-2xl font-bold text-[#262722] dark:text-[#F4F1EA]">
          {dict.cookPage.almostTitle} ({almost.length})
        </h2>
        <p className="mt-1 text-sm text-[#77766F] dark:text-[#B5B2A8]">{dict.cookPage.almostDesc}</p>
        <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {almost.map((m) => (
            <div key={m.recipe.slug} className="flex flex-col gap-3">
              <RecipeCard
                recipe={m.recipe}
                match={m}
                decisionScore={decisionMap[m.recipe.slug]}
              />
              {m.substitutions.length > 0 && (
                <div className="rounded-lg border border-[#E8E3DA] bg-[#F1EDE4]/60 p-3.5 text-xs dark:border-[#2C2D27] dark:bg-[#1C1D19]">
                  {m.substitutions.map((sub) => (
                    <p key={sub.missingIngredient} className="text-[#262722] dark:text-[#F4F1EA]">
                      <span className="font-semibold text-[#D97757]">
                        {language === 'ar' ? sub.missingIngredientAr : sub.missingIngredient}:{' '}
                      </span>
                      {sub.alternatives.map((a) => (language === 'ar' ? a.nameAr : a.name)).join(' / ')}
                    </p>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Tier 3: Creative Suggestions */}
      {creative.length > 0 && (
        <section className="mt-12">
          <h2 className="font-display text-2xl font-bold text-[#262722] dark:text-[#F4F1EA]">
            {dict.cookPage.creativeTitle} ({creative.length})
          </h2>
          <p className="mt-1 text-sm text-[#77766F] dark:text-[#B5B2A8]">{dict.cookPage.creativeDesc}</p>
          <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {creative.map((m) => (
              <RecipeCard
                key={m.recipe.slug}
                recipe={m.recipe}
                match={m}
                decisionScore={decisionMap[m.recipe.slug]}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
