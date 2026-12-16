'use client';

import React from 'react';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { DIFFICULTY_LABELS, OCCASION_LABELS } from '@/lib/i18n';
import type { Recipe, RecipeDecisionScore, RecipeMatchResult } from '@/lib/types';
import { RecipeArtwork } from './RecipeArtwork';
import { useZesta } from './ZestaProvider';

interface RecipeCardProps {
  recipe: Recipe;
  match?: RecipeMatchResult;
  decisionScore?: RecipeDecisionScore;
}

export function RecipeCard({ recipe, match, decisionScore }: RecipeCardProps) {
  const { language, dict, workspace, toggleFavorite } = useZesta();
  const isFav = workspace.favorites.includes(recipe.slug);
  const title = language === 'ar' ? recipe.titleAr || recipe.title : recipe.title;
  const description =
    language === 'ar' ? recipe.descriptionAr || recipe.description : recipe.description;
  const cuisine = language === 'ar' ? recipe.cuisineAr || recipe.cuisine : recipe.cuisine;
  const totalTime = recipe.prepTime + recipe.cookTime;
  const diffLabel = DIFFICULTY_LABELS[recipe.difficulty][language];

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] transition-colors hover:border-[#D97757]/60 dark:border-[#2C2D27] dark:bg-[#1C1D19]">
      <Link href={`/recipes/${recipe.slug}`} className="block">
        <RecipeArtwork
          imageUrl={recipe.imageUrl}
          title={title}
          cuisine={cuisine}
          calories={recipe.nutrition.calories}
          totalMinutes={totalTime}
        />
      </Link>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          {/* Clean unboxed inline metadata with typographic separators */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#77766F] dark:text-[#B5B2A8]">
            <span>{cuisine}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">
              {totalTime} {dict.recipe.min}
            </span>
            <span aria-hidden="true">·</span>
            <span>{diffLabel}</span>
            {recipe.sourceType === 'ai_generated' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#D97757] font-medium">{dict.recipe.aiGeneratedLabel}</span>
              </>
            )}
          </div>

          <Link href={`/recipes/${recipe.slug}`} className="mt-2 block">
            <h3 className="font-display text-lg font-semibold leading-snug text-[#262722] transition-colors group-hover:text-[#D97757] dark:text-[#F4F1EA]">
              {title}
            </h3>
          </Link>

          <p className="mt-1.5 line-clamp-2 text-sm text-[#77766F] dark:text-[#B5B2A8]">
            {description}
          </p>

          {decisionScore && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-[#77766F] dark:text-[#B5B2A8]">
              <span className="font-mono-tabular font-semibold text-[#D97757]">
                {dict.cookPage.decisionFitLabel} {decisionScore.fitScore}/100
              </span>
              <span aria-hidden="true">·</span>
              <span className={decisionScore.isAllergyDietSafe ? 'text-[#87916C] dark:text-[#A4B084]' : 'text-[#B54632]'}>
                {decisionScore.isAllergyDietSafe ? dict.cookPage.safePass : dict.cookPage.safeCaution}
              </span>
              <span aria-hidden="true">·</span>
              <span>{OCCASION_LABELS[decisionScore.occasion][language]}</span>
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[#E8E3DA] pt-3 dark:border-[#2C2D27]">
          <div className="text-xs font-medium text-[#262722] dark:text-[#F4F1EA]">
            {match ? (
              <span className="font-mono-tabular text-[#87916C] dark:text-[#A4B084]">
                {match.compatibilityPercent}% {dict.recipe.matchScore}
              </span>
            ) : (
              <span className="font-mono-tabular text-[#77766F] dark:text-[#B5B2A8]">
                {recipe.nutrition.calories} {dict.recipe.calories}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => toggleFavorite(recipe.slug)}
            aria-label={`${isFav ? dict.recipe.favorited : dict.recipe.favorite}: ${title}`}
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#77766F] transition-colors hover:bg-[#F1EDE4] hover:text-[#D97757] dark:text-[#B5B2A8] dark:hover:bg-[#262722]"
          >
            <Heart
              className={`h-4 w-4 ${isFav ? 'fill-[#D97757] text-[#D97757]' : ''}`}
            />
          </button>
        </div>
      </div>
    </article>
  );
}
