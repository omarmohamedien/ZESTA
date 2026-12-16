'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bookmark,
  ChefHat,
  Globe,
  Menu,
  Moon,
  Settings,
  ShoppingBasket,
  Sun,
  X,
} from 'lucide-react';
import { useZesta } from './ZestaProvider';

export function SiteHeader() {
  const pathname = usePathname();
  const {
    dict,
    language,
    setLanguage,
    theme,
    setTheme,
    firebaseUser,
    authAvailable,
    authLoading,
    signIn,
    signOutUser,
    workspace,
  } = useZesta();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: '/recipes', label: dict.nav.recipes },
    { href: '/fridge', label: dict.nav.fridge },
    { href: '/cook-with-ingredients', label: dict.nav.cookNow },
    { href: '/ai-chef', label: dict.nav.aiChef },
    { href: '/meal-planner', label: dict.nav.planner },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#E8E3DA] bg-[#FAF8F3]/95 backdrop-blur-sm dark:border-[#2C2D27] dark:bg-[#161714]/95">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        {/* Zone 1: Single clean wordmark */}
        <Link
          href="/"
          className="font-display text-2xl font-bold tracking-tight text-[#262722] whitespace-nowrap shrink-0 dark:text-[#F4F1EA]"
        >
          {dict.brand}
        </Link>

        {/* Zone 2: 5 concise single-line text links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#77766F] dark:text-[#B5B2A8]"
        >
          {navItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#262722] dark:hover:text-[#F4F1EA] ${
                  active
                    ? 'text-[#262722] underline decoration-[#D97757] decoration-2 underline-offset-8 dark:text-[#F4F1EA]'
                    : ''
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action ("My Kitchen" drawer/menu trigger) + Mobile menu toggle */}
        <div className="relative flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#262722] px-4 py-2 text-sm font-medium text-[#FAF8F3] transition-colors hover:bg-[#3A3B34] whitespace-nowrap shrink-0 dark:bg-[#D97757] dark:text-[#FAF8F3] dark:hover:bg-[#C66647]"
          >
            <ChefHat className="h-4 w-4 shrink-0" />
            <span>{dict.nav.myKitchen}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#E8E3DA] text-[#262722] lg:hidden dark:border-[#2C2D27] dark:text-[#F4F1EA]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute end-0 top-full mt-2 w-72 rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-4 shadow-lg dark:border-[#2C2D27] dark:bg-[#1F201C]"
            >
              <div className="mb-3 border-b border-[#E8E3DA] pb-3 dark:border-[#2C2D27]">
                <p className="text-sm font-semibold text-[#262722] dark:text-[#F4F1EA]">
                  {workspace.profile.displayName}
                </p>
                <p className="text-xs text-[#77766F] dark:text-[#B5B2A8]">
                  {firebaseUser ? `${dict.nav.syncedAccount} · ${firebaseUser.email}` : dict.nav.guestMode}
                </p>
              </div>

              <div className="flex flex-col gap-1">
                <Link
                  href="/shopping-list"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-[#262722] hover:bg-[#F1EDE4] dark:text-[#F4F1EA] dark:hover:bg-[#2C2D27]"
                >
                  <span className="flex items-center gap-2">
                    <ShoppingBasket className="h-4 w-4 text-[#D97757]" />
                    {dict.nav.shoppingList}
                  </span>
                  <span className="font-mono-tabular text-xs text-[#77766F]">
                    {workspace.shoppingList.filter((i) => !i.purchased).length}
                  </span>
                </Link>

                <Link
                  href="/favorites"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-[#262722] hover:bg-[#F1EDE4] dark:text-[#F4F1EA] dark:hover:bg-[#2C2D27]"
                >
                  <span className="flex items-center gap-2">
                    <Bookmark className="h-4 w-4 text-[#87916C]" />
                    {dict.nav.favorites}
                  </span>
                  <span className="font-mono-tabular text-xs text-[#77766F]">
                    {workspace.favorites.length}
                  </span>
                </Link>

                <Link
                  href="/settings"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[#262722] hover:bg-[#F1EDE4] dark:text-[#F4F1EA] dark:hover:bg-[#2C2D27]"
                >
                  <Settings className="h-4 w-4 text-[#77766F]" />
                  {dict.nav.settings}
                </Link>
              </div>

              <div className="mt-3 flex items-center gap-2 border-t border-[#E8E3DA] pt-3 dark:border-[#2C2D27]">
                <button
                  type="button"
                  onClick={() => setLanguage(language === 'en' ? 'ar' : 'en')}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E8E3DA] bg-[#F1EDE4] px-3 py-2 text-xs font-medium text-[#262722] transition-colors hover:border-[#D97757] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]"
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>{language === 'en' ? 'العربية' : 'English'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
                  aria-label="Toggle color appearance"
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-[#E8E3DA] bg-[#F1EDE4] px-3 py-2 text-xs font-medium text-[#262722] transition-colors hover:border-[#D97757] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]"
                >
                  {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                </button>
              </div>

              {authAvailable && (
                <div className="mt-3 border-t border-[#E8E3DA] pt-3 dark:border-[#2C2D27]">
                  {firebaseUser ? (
                    <button
                      type="button"
                      onClick={() => {
                        signOutUser();
                        setMenuOpen(false);
                      }}
                      className="w-full rounded-lg border border-[#E8E3DA] px-3 py-2 text-xs font-medium text-[#262722] hover:bg-[#F1EDE4] dark:border-[#2C2D27] dark:text-[#F4F1EA] dark:hover:bg-[#2C2D27]"
                    >
                      {dict.nav.signOut}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={authLoading}
                      onClick={() => signIn()}
                      className="w-full rounded-lg bg-[#D97757] px-3 py-2 text-xs font-medium text-[#FAF8F3] hover:bg-[#C66647] disabled:opacity-60"
                    >
                      {dict.nav.signIn}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#E8E3DA] bg-[#FAF8F3] px-4 py-4 lg:hidden dark:border-[#2C2D27] dark:bg-[#161714]">
          <nav className="flex flex-col gap-1">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[#262722] hover:bg-[#F1EDE4] dark:text-[#F4F1EA] dark:hover:bg-[#262722]"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/shopping-list"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[#262722] hover:bg-[#F1EDE4] dark:text-[#F4F1EA] dark:hover:bg-[#2C2D27]"
            >
              {dict.nav.shoppingList}
            </Link>
            <Link
              href="/favorites"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[#262722] hover:bg-[#F1EDE4] dark:text-[#F4F1EA] dark:hover:bg-[#2C2D27]"
            >
              {dict.nav.favorites}
            </Link>
            <Link
              href="/settings"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[#262722] hover:bg-[#F1EDE4] dark:text-[#F4F1EA] dark:hover:bg-[#2C2D27]"
            >
              {dict.nav.settings}
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
