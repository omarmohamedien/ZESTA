'use client';

import React, { useState } from 'react';
import { ALLERGY_OPTIONS, CUISINE_OPTIONS } from '@/lib/i18n';
import type { CookingSkill } from '@/lib/types';
import { useZesta } from './ZestaProvider';

export function OnboardingBanner() {
  const { workspace, language, dict, hydrated, updatePreferences } = useZesta();
  const [selectedCuisines, setSelectedCuisines] = useState<string[]>(workspace.preferences.cuisines);
  const [selectedAllergies, setSelectedAllergies] = useState<string[]>(workspace.preferences.allergies);
  const [skill, setSkill] = useState<CookingSkill>(workspace.preferences.cookingSkill);

  if (!hydrated || workspace.preferences.onboardingCompleted) {
    return null;
  }

  const toggleItem = (list: string[], value: string, setter: (next: string[]) => void) => {
    setter(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  return (
    <section
      aria-label={dict.onboarding.title}
      className="mx-auto mt-6 max-w-6xl px-4 sm:px-6"
    >
      <div className="rounded-xl border border-[#E8E3DA] bg-[#F1EDE4] p-6 dark:border-[#2C2D27] dark:bg-[#1F201C]">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#262722] dark:text-[#F4F1EA]">
              {dict.onboarding.title}
            </h2>
            <p className="mt-1 text-sm text-[#77766F] dark:text-[#B5B2A8]">
              {dict.onboarding.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => updatePreferences({ onboardingCompleted: true })}
            className="self-start rounded-lg px-3 py-1.5 text-xs font-medium text-[#77766F] underline hover:text-[#262722] dark:text-[#B5B2A8] dark:hover:text-[#F4F1EA]"
          >
            {dict.onboarding.skip}
          </button>
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-3">
          <div>
            <p className="mb-2 text-xs font-semibold text-[#262722] dark:text-[#F4F1EA]">
              {dict.onboarding.cuisinesLabel}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {CUISINE_OPTIONS.slice(0, 6).map((c) => {
                const active = selectedCuisines.includes(c.value);
                return (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => toggleItem(selectedCuisines, c.value, setSelectedCuisines)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#262722] bg-[#262722] text-[#FAF8F3] dark:border-[#D97757] dark:bg-[#D97757]'
                        : 'border-[#E8E3DA] bg-[#FAF8F3] text-[#262722] hover:border-[#D97757] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]'
                    }`}
                  >
                    {language === 'ar' ? c.ar : c.en}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-[#262722] dark:text-[#F4F1EA]">
              {dict.onboarding.allergiesLabel}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {ALLERGY_OPTIONS.slice(0, 6).map((a) => {
                const active = selectedAllergies.includes(a.value);
                return (
                  <button
                    key={a.value}
                    type="button"
                    onClick={() => toggleItem(selectedAllergies, a.value, setSelectedAllergies)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#B54632] bg-[#B54632] text-[#FAF8F3]'
                        : 'border-[#E8E3DA] bg-[#FAF8F3] text-[#262722] hover:border-[#B54632] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]'
                    }`}
                  >
                    {language === 'ar' ? a.ar : a.en}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col justify-between gap-3">
            <div>
              <label
                htmlFor="onboarding-skill"
                className="mb-2 block text-xs font-semibold text-[#262722] dark:text-[#F4F1EA]"
              >
                {dict.onboarding.skillLabel}
              </label>
              <select
                id="onboarding-skill"
                value={skill}
                onChange={(e) => setSkill(e.target.value as CookingSkill)}
                className="w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 py-2 text-sm text-[#262722] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]"
              >
                <option value="beginner">{language === 'ar' ? 'مبتدئ' : 'Beginner'}</option>
                <option value="intermediate">{language === 'ar' ? 'متوسط' : 'Intermediate'}</option>
                <option value="advanced">{language === 'ar' ? 'متقدم' : 'Advanced'}</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() =>
                updatePreferences({
                  cuisines: selectedCuisines,
                  allergies: selectedAllergies,
                  cookingSkill: skill,
                  onboardingCompleted: true,
                })
              }
              className="min-h-[40px] rounded-lg bg-[#D97757] px-4 py-2 text-sm font-medium text-[#FAF8F3] hover:bg-[#C66647]"
            >
              {dict.onboarding.saveProfile}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
