'use client';

import React from 'react';
import Link from 'next/link';
import { Globe, Moon, Sun } from 'lucide-react';
import { useZesta } from './ZestaProvider';

export function SiteFooter() {
  const { dict, language, setLanguage, theme, setTheme } = useZesta();

  return (
    <footer className="mt-20 border-t border-[#E8E3DA] bg-[#F1EDE4]/60 dark:border-[#2C2D27] dark:bg-[#1C1D19]">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-12 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1.5">
          <p className="font-display text-xl font-bold text-[#262722] dark:text-[#F4F1EA]">
            {dict.brand}
          </p>
          <p className="text-sm text-[#77766F] dark:text-[#B5B2A8]">{dict.tagline}</p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm text-[#77766F] dark:text-[#B5B2A8]">
          <Link href="/recipes" className="hover:text-[#262722] dark:hover:text-[#F4F1EA]">
            {dict.nav.recipes}
          </Link>
          <Link href="/fridge" className="hover:text-[#262722] dark:hover:text-[#F4F1EA]">
            {dict.nav.fridge}
          </Link>
          <Link
            href="/cook-with-ingredients"
            className="hover:text-[#262722] dark:hover:text-[#F4F1EA]"
          >
            {dict.nav.cookNow}
          </Link>
          <Link href="/ai-chef" className="hover:text-[#262722] dark:hover:text-[#F4F1EA]">
            {dict.nav.aiChef}
          </Link>
          <Link href="/meal-planner" className="hover:text-[#262722] dark:hover:text-[#F4F1EA]">
            {dict.nav.planner}
          </Link>
          <Link href="/shopping-list" className="hover:text-[#262722] dark:hover:text-[#F4F1EA]">
            {dict.nav.shoppingList}
          </Link>
          <Link href="/settings" className="hover:text-[#262722] dark:hover:text-[#F4F1EA]">
            {dict.nav.settings}
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLanguage(language === 'en' ? 'ar' : 'en')}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3.5 py-2 text-xs font-medium text-[#262722] hover:border-[#D97757] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{language === 'en' ? 'العربية' : 'English'}</span>
          </button>

          <button
            type="button"
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            aria-label="Toggle theme"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 py-2 text-xs font-medium text-[#262722] hover:border-[#D97757] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]"
          >
            {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </footer>
  );
}
