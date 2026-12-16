'use client';

import React, { useState } from 'react';
import { Download, RotateCcw, Trash2 } from 'lucide-react';
import { useZesta } from '@/components/ZestaProvider';
import { ALLERGY_OPTIONS, CUISINE_OPTIONS, DIETARY_OPTIONS } from '@/lib/i18n';
import type { BudgetPreference, CookingSkill, MeasurementSystem } from '@/lib/types';

export default function SettingsPage() {
  const {
    workspace,
    language,
    setLanguage,
    theme,
    setTheme,
    dict,
    firebaseUser,
    authAvailable,
    authError,
    signIn,
    signOutUser,
    updateProfile,
    updatePreferences,
    resetPreferences,
    clearAllData,
  } = useZesta();

  const [displayName, setDisplayName] = useState(workspace.profile.displayName);
  const [favText, setFavText] = useState(workspace.preferences.favoriteIngredients.join(', '));
  const [dislikeText, setDislikeText] = useState(workspace.preferences.dislikedIngredients.join(', '));
  const [savedBanner, setSavedBanner] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const toggleArr = (list: string[], val: string, key: 'cuisines' | 'allergies' | 'dietaryRestrictions') => {
    const next = list.includes(val) ? list.filter((x) => x !== val) : [...list, val];
    updatePreferences({ [key]: next });
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({ displayName: displayName.trim() || 'Home Cook' });
    updatePreferences({
      favoriteIngredients: favText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      dislikedIngredients: dislikeText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      onboardingCompleted: true,
    });
    setSavedBanner(true);
    window.setTimeout(() => setSavedBanner(false), 2500);
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zesta-kitchen-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="border-b border-[#E8E3DA] pb-6 dark:border-[#2C2D27]">
        <h1 className="font-display text-3xl font-bold text-[#262722] dark:text-[#F4F1EA]">
          {dict.settingsPage.title}
        </h1>
        <p className="mt-2 text-sm text-[#77766F] dark:text-[#B5B2A8]">
          {dict.settingsPage.subtitle}
        </p>
      </div>

      {savedBanner && (
        <div className="mt-4 rounded-lg border border-[#87916C] bg-[#87916C]/15 px-4 py-3 text-sm font-medium">
          {dict.settingsPage.savedNotice}
        </div>
      )}

      <div className="mt-8 space-y-8">
        {/* Account */}
        <section className="rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-6 dark:border-[#2C2D27] dark:bg-[#1C1D19]">
          <h2 className="font-display text-xl font-semibold">{dict.settingsPage.accountCard}</h2>
          <p className="mt-1 text-sm text-[#77766F] dark:text-[#B5B2A8]">
            {firebaseUser
              ? `${dict.nav.syncedAccount}: ${firebaseUser.email}`
              : dict.nav.guestMode}
          </p>
          {authError && <p className="mt-2 text-xs text-[#B54632]">{authError}</p>}
          {authAvailable && (
            <div className="mt-4">
              {firebaseUser ? (
                <button
                  type="button"
                  onClick={signOutUser}
                  className="min-h-[40px] rounded-lg border border-[#E8E3DA] px-4 py-2 text-xs font-medium dark:border-[#2C2D27]"
                >
                  {dict.nav.signOut}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={signIn}
                  className="min-h-[40px] rounded-lg bg-[#D97757] px-4 py-2 text-xs font-semibold text-white"
                >
                  {dict.nav.signIn}
                </button>
              )}
            </div>
          )}
        </section>

        {/* Display & Regional */}
        <section className="rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-6 dark:border-[#2C2D27] dark:bg-[#1C1D19]">
          <h2 className="font-display text-xl font-semibold">{dict.settingsPage.preferencesCard}</h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-lang" className="mb-1 block text-xs font-medium">
                {dict.settingsPage.language}
              </label>
              <select
                id="set-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'en' | 'ar')}
                className="min-h-[42px] w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
              >
                <option value="en">English (LTR)</option>
                <option value="ar">العربية (RTL)</option>
              </select>
            </div>

            <div>
              <label htmlFor="set-theme" className="mb-1 block text-xs font-medium">
                {dict.settingsPage.appearance}
              </label>
              <select
                id="set-theme"
                value={theme}
                onChange={(e) => setTheme(e.target.value as 'light' | 'dark')}
                className="min-h-[42px] w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
              >
                <option value="light">{dict.settingsPage.light}</option>
                <option value="dark">{dict.settingsPage.dark}</option>
              </select>
            </div>

            <div>
              <label htmlFor="set-units" className="mb-1 block text-xs font-medium">
                {dict.settingsPage.units}
              </label>
              <select
                id="set-units"
                value={workspace.profile.measurementSystem}
                onChange={(e) =>
                  updateProfile({ measurementSystem: e.target.value as MeasurementSystem })
                }
                className="min-h-[42px] w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
              >
                <option value="metric">{dict.settingsPage.metric}</option>
                <option value="imperial">{dict.settingsPage.imperial}</option>
              </select>
            </div>

            <div>
              <label htmlFor="set-tz" className="mb-1 block text-xs font-medium">
                {dict.settingsPage.timezone}
              </label>
              <input
                id="set-tz"
                type="text"
                value={workspace.profile.timezone}
                onChange={(e) => updateProfile({ timezone: e.target.value })}
                className="min-h-[42px] w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
              />
            </div>

            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input
                type="checkbox"
                checked={workspace.profile.notificationsEnabled}
                onChange={(e) => updateProfile({ notificationsEnabled: e.target.checked })}
              />
              <span>{dict.settingsPage.notifications}</span>
            </label>
          </div>
        </section>

        {/* Taste Profile & Allergies */}
        <form
          onSubmit={handleSaveProfile}
          className="rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-6 dark:border-[#2C2D27] dark:bg-[#1C1D19]"
        >
          <h2 className="font-display text-xl font-semibold">{dict.settingsPage.tasteCard}</h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-name" className="mb-1 block text-xs font-medium">
                {dict.settingsPage.displayName}
              </label>
              <input
                id="set-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
              />
            </div>

            <div>
              <label htmlFor="set-skill" className="mb-1 block text-xs font-medium">
                {dict.settingsPage.skill}
              </label>
              <select
                id="set-skill"
                value={workspace.preferences.cookingSkill}
                onChange={(e) =>
                  updatePreferences({ cookingSkill: e.target.value as CookingSkill })
                }
                className="min-h-[42px] w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
              >
                <option value="beginner">{language === 'ar' ? 'مبتدئ' : 'Beginner'}</option>
                <option value="intermediate">{language === 'ar' ? 'متوسط' : 'Intermediate'}</option>
                <option value="advanced">{language === 'ar' ? 'متقدم' : 'Advanced'}</option>
              </select>
            </div>

            <div>
              <label htmlFor="set-budget" className="mb-1 block text-xs font-medium">
                {dict.settingsPage.budget}
              </label>
              <select
                id="set-budget"
                value={workspace.preferences.budgetPreference}
                onChange={(e) =>
                  updatePreferences({ budgetPreference: e.target.value as BudgetPreference })
                }
                className="min-h-[42px] w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
              >
                <option value="budget">{language === 'ar' ? 'اقتصادي' : 'Budget-friendly'}</option>
                <option value="moderate">{language === 'ar' ? 'متوسط' : 'Moderate'}</option>
                <option value="premium">{language === 'ar' ? 'فاخر' : 'Premium'}</option>
              </select>
            </div>

            <div>
              <label htmlFor="set-time" className="mb-1 block text-xs font-medium">
                {dict.settingsPage.maxCookTime}
              </label>
              <input
                id="set-time"
                type="number"
                min="10"
                max="240"
                value={workspace.preferences.preferredCookingTime}
                onChange={(e) =>
                  updatePreferences({ preferredCookingTime: Number(e.target.value) || 45 })
                }
                className="font-mono-tabular min-h-[42px] w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
              />
            </div>

            <div>
              <label htmlFor="set-servings" className="mb-1 block text-xs font-medium">
                {dict.settingsPage.defaultServings}
              </label>
              <input
                id="set-servings"
                type="number"
                min="1"
                max="20"
                value={workspace.preferences.defaultServings}
                onChange={(e) =>
                  updatePreferences({ defaultServings: Number(e.target.value) || 2 })
                }
                className="font-mono-tabular min-h-[42px] w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
              />
            </div>

            <div>
              <label htmlFor="set-fav-ing" className="mb-1 block text-xs font-medium">
                {dict.settingsPage.favoriteIngredients}
              </label>
              <input
                id="set-fav-ing"
                type="text"
                value={favText}
                onChange={(e) => setFavText(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="set-dis-ing" className="mb-1 block text-xs font-medium">
                {dict.settingsPage.dislikedIngredients}
              </label>
              <input
                id="set-dis-ing"
                type="text"
                value={dislikeText}
                onChange={(e) => setDislikeText(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
              />
            </div>
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <p className="mb-2 text-xs font-semibold">{dict.onboarding.cuisinesLabel}</p>
              <div className="flex flex-wrap gap-1.5">
                {CUISINE_OPTIONS.map((c) => {
                  const active = workspace.preferences.cuisines.includes(c.value);
                  return (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => toggleArr(workspace.preferences.cuisines, c.value, 'cuisines')}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        active
                          ? 'border-[#262722] bg-[#262722] text-white dark:border-[#D97757] dark:bg-[#D97757]'
                          : 'border-[#E8E3DA] bg-[#F1EDE4]/60 dark:border-[#2C2D27] dark:bg-[#262722]'
                      }`}
                    >
                      {language === 'ar' ? c.ar : c.en}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-[#B54632]">{dict.onboarding.allergiesLabel}</p>
              <div className="flex flex-wrap gap-1.5">
                {ALLERGY_OPTIONS.map((a) => {
                  const active = workspace.preferences.allergies.includes(a.value);
                  return (
                    <button
                      key={a.value}
                      type="button"
                      onClick={() => toggleArr(workspace.preferences.allergies, a.value, 'allergies')}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        active
                          ? 'border-[#B54632] bg-[#B54632] text-white'
                          : 'border-[#E8E3DA] bg-[#F1EDE4]/60 dark:border-[#2C2D27] dark:bg-[#262722]'
                      }`}
                    >
                      {language === 'ar' ? a.ar : a.en}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold">{dict.recipesPage.allDiets}</p>
              <div className="flex flex-wrap gap-1.5">
                {DIETARY_OPTIONS.map((d) => {
                  const active = workspace.preferences.dietaryRestrictions.includes(d.value);
                  return (
                    <button
                      key={d.value}
                      type="button"
                      onClick={() =>
                        toggleArr(workspace.preferences.dietaryRestrictions, d.value, 'dietaryRestrictions')
                      }
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        active
                          ? 'border-[#87916C] bg-[#87916C] text-white'
                          : 'border-[#E8E3DA] bg-[#F1EDE4]/60 dark:border-[#2C2D27] dark:bg-[#262722]'
                      }`}
                    >
                      {language === 'ar' ? d.ar : d.en}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="mt-6 min-h-[44px] rounded-lg bg-[#D97757] px-5 py-2 text-sm font-semibold text-white hover:bg-[#C66647]"
          >
            {dict.fridgePage.save}
          </button>
        </form>

        {/* Export & Reset */}
        <section className="rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-6 dark:border-[#2C2D27] dark:bg-[#1C1D19]">
          <h2 className="font-display text-xl font-semibold">{dict.settingsPage.dataCard}</h2>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E8E3DA] px-4 py-2 text-xs font-medium dark:border-[#2C2D27]"
            >
              <Download className="h-4 w-4" />
              <span>{dict.settingsPage.exportJson}</span>
            </button>

            <button
              type="button"
              onClick={resetPreferences}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E8E3DA] px-4 py-2 text-xs font-medium dark:border-[#2C2D27]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{dict.settingsPage.resetPrefs}</span>
            </button>

            {confirmClear ? (
              <button
                type="button"
                onClick={async () => {
                  await clearAllData();
                  setConfirmClear(false);
                }}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#B54632] px-4 py-2 text-xs font-semibold text-white"
              >
                <Trash2 className="h-4 w-4" />
                <span>{dict.settingsPage.confirmDelete}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#B54632]/50 px-4 py-2 text-xs font-medium text-[#B54632]"
              >
                <Trash2 className="h-4 w-4" />
                <span>{dict.settingsPage.deleteAccount}</span>
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
