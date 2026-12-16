'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { RecipeCard } from '@/components/RecipeCard';
import { useZesta } from '@/components/ZestaProvider';
import { matchRecipesToInventory } from '@/lib/recipe-engine';

export default function FavoritesPage() {
  const { workspace, allRecipes, dict } = useZesta();

  const favoriteRecipes = useMemo(
    () => allRecipes.filter((r) => workspace.favorites.includes(r.slug)),
    [allRecipes, workspace.favorites],
  );

  const matches = useMemo(
    () => matchRecipesToInventory(favoriteRecipes, workspace.inventory, workspace.preferences),
    [favoriteRecipes, workspace.inventory, workspace.preferences],
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="border-b border-[#E8E3DA] pb-6 dark:border-[#2C2D27]">
        <h1 className="font-display text-3xl font-bold text-[#262722] dark:text-[#F4F1EA]">
          {dict.favoritesPage.title}
        </h1>
        <p className="mt-2 text-sm text-[#77766F] dark:text-[#B5B2A8]">
          {dict.favoritesPage.subtitle}
        </p>
      </div>

      {favoriteRecipes.length === 0 ? (
        <div className="mt-10 rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-10 text-center dark:border-[#2C2D27] dark:bg-[#1C1D19]">
          <p className="text-sm text-[#77766F] dark:text-[#B5B2A8]">{dict.favoritesPage.empty}</p>
          <Link
            href="/recipes"
            className="mt-4 inline-flex min-h-[42px] items-center rounded-lg bg-[#D97757] px-5 py-2 text-sm font-semibold text-white"
          >
            {dict.favoritesPage.exploreBtn}
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {favoriteRecipes.map((recipe) => (
            <RecipeCard
              key={recipe.slug}
              recipe={recipe}
              match={matches.find((m) => m.recipe.slug === recipe.slug)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
