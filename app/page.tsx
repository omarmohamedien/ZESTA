'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowRight, Check, Heart, Share2 } from 'lucide-react';
import { OnboardingBanner } from '@/components/OnboardingBanner';
import { RecipeArtwork } from '@/components/RecipeArtwork';
import { RecipeCard } from '@/components/RecipeCard';
import { useZesta } from '@/components/ZestaProvider';
import { HERO_IMAGE_PATH } from '@/lib/curated-recipes';
import { CATEGORY_LABELS, DIFFICULTY_LABELS, STORAGE_LABELS } from '@/lib/i18n';
import { assessExpiration, matchRecipesToInventory } from '@/lib/recipe-engine';

export default function HomePage() {
  const { workspace, allRecipes, dailyRecipe, language, dict, toggleFavorite } = useZesta();
  const [copiedDaily, setCopiedDaily] = useState(false);

  const matches = useMemo(
    () => matchRecipesToInventory(allRecipes, workspace.inventory, workspace.preferences),
    [allRecipes, workspace.inventory, workspace.preferences],
  );

  const dailyTitle = language === 'ar' ? dailyRecipe.titleAr : dailyRecipe.title;
  const dailyDesc = language === 'ar' ? dailyRecipe.descriptionAr : dailyRecipe.description;
  const dailyCuisine = language === 'ar' ? dailyRecipe.cuisineAr : dailyRecipe.cuisine;
  const dailyTotal = dailyRecipe.prepTime + dailyRecipe.cookTime;
  const isDailyFav = workspace.favorites.includes(dailyRecipe.slug);

  const expiringItems = useMemo(() => {
    return workspace.inventory.filter((item) => {
      const a = assessExpiration(item.expirationDate);
      return a.status === 'expiring_soon' || a.status === 'expires_today' || a.status === 'expired';
    });
  }, [workspace.inventory]);

  const topMatches = matches.slice(0, 3);
  const curatedShowcase = allRecipes.slice(0, 4);

  const handleShareDaily = async () => {
    const shareUrl = `${window.location.origin}/recipes/${dailyRecipe.slug}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedDaily(true);
      window.setTimeout(() => setCopiedDaily(false), 2000);
    } catch {
      setCopiedDaily(false);
    }
  };

  return (
    <div className="pb-12">
      {/* Hero Section */}
      <section className="border-b border-[#E8E3DA] bg-[#FAF8F3] dark:border-[#2C2D27] dark:bg-[#161714]">
        <div className="mx-auto grid max-w-6xl items-stretch gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-16">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="flex flex-col justify-center lg:col-span-6"
          >
            <p className="text-xs font-semibold tracking-wide text-[#D97757]">
              {dict.hero.kicker}
            </p>
            <h1 className="font-display text-balance mt-3 text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.1] tracking-tight text-[#262722] dark:text-[#F4F1EA]">
              {dict.hero.headline}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#77766F] dark:text-[#B5B2A8]">
              {dict.hero.subheading}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/cook-with-ingredients"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#D97757] px-5 py-2.5 text-sm font-semibold text-[#FAF8F3] transition-colors hover:bg-[#C66647]"
              >
                <span>{dict.hero.primaryCta}</span>
                <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              </Link>
              <Link
                href="/fridge"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E8E3DA] bg-[#F1EDE4] px-5 py-2.5 text-sm font-semibold text-[#262722] transition-colors hover:border-[#D97757] dark:border-[#2C2D27] dark:bg-[#23241F] dark:text-[#F4F1EA]"
              >
                {dict.hero.secondaryCta}
              </Link>
            </div>
          </motion.div>

          <div className="relative min-h-[300px] overflow-hidden rounded-xl border border-[#E8E3DA] bg-[#F1EDE4] lg:col-span-6 lg:min-h-[420px] dark:border-[#2C2D27] dark:bg-[#23241F]">
            <Image
              src={HERO_IMAGE_PATH}
              alt="ZESTA editorial kitchen counter with fresh tomatoes, herbs, olive oil, and handmade pasta"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      </section>

      <OnboardingBanner />

      {/* Daily Recipe Section */}
      <section className="mx-auto mt-14 max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#262722] dark:text-[#F4F1EA]">
              {dict.home.dailyRecipeTitle}
            </h2>
            <p className="mt-1 text-sm text-[#77766F] dark:text-[#B5B2A8]">
              {dict.home.dailyRecipeSubtitle}
            </p>
          </div>
          <Link
            href="/recipes"
            className="text-sm font-medium text-[#D97757] hover:underline"
          >
            {dict.home.viewAllRecipes}
          </Link>
        </div>

        <div className="mt-6 grid overflow-hidden rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] lg:grid-cols-12 dark:border-[#2C2D27] dark:bg-[#1C1D19]">
          <Link href={`/recipes/${dailyRecipe.slug}`} className="lg:col-span-6 block">
            <RecipeArtwork
              imageUrl={dailyRecipe.imageUrl}
              title={dailyTitle}
              cuisine={dailyCuisine}
              calories={dailyRecipe.nutrition.calories}
              totalMinutes={dailyTotal}
              className="h-full min-h-[280px] aspect-[4/3] lg:aspect-auto"
            />
          </Link>

          <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#77766F] dark:text-[#B5B2A8]">
                <span>{dailyCuisine}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {dailyRecipe.prepTime}+{dailyRecipe.cookTime} {dict.recipe.min}
                </span>
                <span aria-hidden="true">·</span>
                <span>{DIFFICULTY_LABELS[dailyRecipe.difficulty][language]}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {dailyRecipe.servings} {dict.recipe.servings}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  ~{dailyRecipe.nutrition.calories} {dict.recipe.calories}
                </span>
                {dailyRecipe.estimatedCostUsd > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      {dict.recipe.estCost} ${dailyRecipe.estimatedCostUsd.toFixed(2)}
                    </span>
                  </>
                )}
              </div>

              <Link href={`/recipes/${dailyRecipe.slug}`} className="mt-3 block">
                <h3 className="font-display text-2xl font-bold text-[#262722] hover:text-[#D97757] dark:text-[#F4F1EA]">
                  {dailyTitle}
                </h3>
              </Link>

              <p className="mt-2.5 text-sm leading-relaxed text-[#77766F] dark:text-[#B5B2A8]">
                {dailyDesc}
              </p>

              <div className="mt-5 border-t border-[#E8E3DA] pt-4 dark:border-[#2C2D27]">
                <p className="text-xs font-semibold text-[#262722] dark:text-[#F4F1EA]">
                  {dict.recipe.ingredients}
                </p>
                <p className="mt-1.5 text-sm text-[#77766F] dark:text-[#B5B2A8]">
                  {dailyRecipe.ingredients
                    .slice(0, 6)
                    .map((i) => (language === 'ar' ? i.nameAr : i.name))
                    .join(' · ')}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href={`/cooking/${dailyRecipe.slug}`}
                className="inline-flex min-h-[42px] items-center rounded-lg bg-[#262722] px-4 py-2 text-sm font-medium text-[#FAF8F3] hover:bg-[#3A3B34] dark:bg-[#D97757] dark:hover:bg-[#C66647]"
              >
                {dict.recipe.startCooking}
              </Link>

              <button
                type="button"
                onClick={() => toggleFavorite(dailyRecipe.slug)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#E8E3DA] px-3.5 py-2 text-sm font-medium text-[#262722] hover:border-[#D97757] dark:border-[#2C2D27] dark:text-[#F4F1EA]"
              >
                <Heart className={`h-4 w-4 ${isDailyFav ? 'fill-[#D97757] text-[#D97757]' : ''}`} />
                <span>{isDailyFav ? dict.recipe.favorited : dict.recipe.favorite}</span>
              </button>

              <button
                type="button"
                onClick={handleShareDaily}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#E8E3DA] px-3.5 py-2 text-sm font-medium text-[#262722] hover:border-[#D97757] dark:border-[#2C2D27] dark:text-[#F4F1EA]"
              >
                {copiedDaily ? <Check className="h-4 w-4 text-[#87916C]" /> : <Share2 className="h-4 w-4" />}
                <span>{copiedDaily ? dict.recipe.copied : dict.recipe.share}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Smart Fridge + What Can I Cook Preview */}
      <section className="mx-auto mt-14 grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-12">
        {/* Smart Fridge Preview */}
        <div className="flex flex-col justify-between rounded-xl border border-[#E8E3DA] bg-[#F1EDE4]/60 p-6 lg:col-span-5 dark:border-[#2C2D27] dark:bg-[#1C1D19]">
          <div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#262722] dark:text-[#F4F1EA]">
                  {dict.home.smartFridgeTitle}
                </h2>
                <p className="mt-1 text-sm text-[#77766F] dark:text-[#B5B2A8]">
                  {dict.home.smartFridgeSubtitle}
                </p>
              </div>
              <span className="font-mono-tabular text-lg font-semibold text-[#262722] dark:text-[#F4F1EA]">
                {workspace.inventory.length}
              </span>
            </div>

            {expiringItems.length > 0 && (
              <div className="mt-4 rounded-lg border border-[#D97757]/40 bg-[#FAF8F3] px-4 py-3 text-xs text-[#262722] dark:bg-[#23241F] dark:text-[#F4F1EA]">
                <span className="font-semibold text-[#D97757]">
                  {expiringItems.length} {dict.fridgePage.expiringSoon}:{' '}
                </span>
                {expiringItems
                  .slice(0, 3)
                  .map((i) => (language === 'ar' ? i.nameAr || i.name : i.name))
                  .join(', ')}
              </div>
            )}

            <ul className="mt-5 divide-y divide-[#E8E3DA] dark:divide-[#2C2D27]">
              {workspace.inventory.slice(0, 5).map((item) => (
                <li key={item.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <span className="font-medium text-[#262722] dark:text-[#F4F1EA]">
                      {language === 'ar' ? item.nameAr || item.name : item.name}
                    </span>
                    <span className="ms-2 text-xs text-[#77766F] dark:text-[#B5B2A8]">
                      {CATEGORY_LABELS[item.category][language]} · {STORAGE_LABELS[item.storageLocation][language]}
                    </span>
                  </div>
                  <span className="font-mono-tabular text-xs font-medium text-[#262722] dark:text-[#F4F1EA]">
                    {item.quantity} {item.unit}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6">
            <Link
              href="/fridge"
              className="inline-flex min-h-[42px] w-full items-center justify-center rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-4 py-2 text-sm font-semibold text-[#262722] hover:border-[#D97757] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]"
            >
              {dict.home.openFridge}
            </Link>
          </div>
        </div>

        {/* What Can I Cook Preview */}
        <div className="flex flex-col justify-between rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-6 lg:col-span-7 dark:border-[#2C2D27] dark:bg-[#1C1D19]">
          <div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#262722] dark:text-[#F4F1EA]">
                  {dict.home.whatCanICookTitle}
                </h2>
                <p className="mt-1 text-sm text-[#77766F] dark:text-[#B5B2A8]">
                  {dict.home.whatCanICookSubtitle}
                </p>
              </div>
              <Link
                href="/cook-with-ingredients"
                className="text-sm font-medium text-[#D97757] hover:underline whitespace-nowrap"
              >
                {dict.home.openCookMatch}
              </Link>
            </div>

            <div className="mt-5 divide-y divide-[#E8E3DA] dark:divide-[#2C2D27]">
              {topMatches.map((m) => (
                <Link
                  key={m.recipe.slug}
                  href={`/recipes/${m.recipe.slug}`}
                  className="flex flex-col gap-2 py-3.5 transition-colors hover:bg-[#F1EDE4]/50 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-[#23241F]"
                >
                  <div>
                    <p className="font-display text-base font-semibold text-[#262722] dark:text-[#F4F1EA]">
                      {language === 'ar' ? m.recipe.titleAr : m.recipe.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#77766F] dark:text-[#B5B2A8]">
                      {m.missingIngredients.length === 0
                        ? dict.cookPage.readyDesc
                        : `${dict.recipe.missing}: ${m.missingIngredients
                            .map((ing) => (language === 'ar' ? ing.nameAr : ing.name))
                            .join(', ')}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono-tabular text-sm font-semibold text-[#87916C] dark:text-[#A4B084]">
                      {m.compatibilityPercent}%
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#77766F] rtl:rotate-180" />
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E3DA] pt-4 dark:border-[#2C2D27]">
            <span className="text-xs text-[#77766F] dark:text-[#B5B2A8]">
              {workspace.preferences.allergies.length > 0
                ? `${dict.common.allergySafeNote}: ${workspace.preferences.allergies.join(', ')}`
                : dict.home.personalizedTitle}
            </span>
            <Link
              href="/settings"
              className="text-xs font-semibold text-[#262722] underline hover:text-[#D97757] dark:text-[#F4F1EA]"
            >
              {dict.home.customizeTaste}
            </Link>
          </div>
        </div>
      </section>

      {/* Curated Recipes Showcase */}
      <section className="mx-auto mt-16 max-w-6xl px-4 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-display text-2xl font-bold text-[#262722] dark:text-[#F4F1EA]">
            {dict.home.popularTitle}
          </h2>
          <Link href="/recipes" className="text-sm font-medium text-[#D97757] hover:underline">
            {dict.home.viewAllRecipes}
          </Link>
        </div>

        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {curatedShowcase.map((recipe) => {
            const match = matches.find((m) => m.recipe.slug === recipe.slug);
            return <RecipeCard key={recipe.slug} recipe={recipe} match={match} />;
          })}
        </div>
      </section>

      {/* How ZESTA Works */}
      <section className="mx-auto mt-16 max-w-6xl px-4 sm:px-6">
        <h2 className="font-display text-2xl font-bold text-[#262722] dark:text-[#F4F1EA]">
          {dict.home.howItWorksTitle}
        </h2>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {dict.home.steps.map((step) => (
            <div
              key={step.num}
              className="rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-6 dark:border-[#2C2D27] dark:bg-[#1C1D19]"
            >
              <p className="font-mono-tabular text-sm font-semibold text-[#D97757]">{step.num}</p>
              <h3 className="font-display mt-2 text-lg font-semibold text-[#262722] dark:text-[#F4F1EA]">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#77766F] dark:text-[#B5B2A8]">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
