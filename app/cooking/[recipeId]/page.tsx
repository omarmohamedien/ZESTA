'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import Markdown from 'react-markdown';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  MessageSquare,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { useZesta } from '@/components/ZestaProvider';
import { authFetch } from '@/lib/firebase';

function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function CookingModePage() {
  const params = useParams<{ recipeId: string }>();
  const recipeId = params?.recipeId ?? '';

  const {
    allRecipes,
    workspace,
    language,
    dict,
    timers,
    addTimer,
    toggleTimer,
    resetTimer,
    removeTimer,
    saveCookingSession,
  } = useZesta();

  const recipe = useMemo(() => allRecipes.find((r) => r.slug === recipeId), [allRecipes, recipeId]);
  const savedSession = workspace.cookingSessions[recipeId];

  const [stepIdx, setStepIdx] = useState<number>(savedSession?.currentStep ?? 0);
  const [completedSteps, setCompletedSteps] = useState<number[]>(savedSession?.completedSteps ?? []);
  const [customLabel, setCustomLabel] = useState('');
  const [customMinutes, setCustomMinutes] = useState('5');
  const [chefModalOpen, setChefModalOpen] = useState(false);
  const [chefQuestion, setChefQuestion] = useState('');
  const [chefReply, setChefReply] = useState<string | null>(null);
  const [chefLoading, setChefLoading] = useState(false);
  const [chefError, setChefError] = useState<string | null>(null);

  useEffect(() => {
    if (!recipe) return;
    const bounded = Math.min(Math.max(0, stepIdx), recipe.instructions.length - 1);
    saveCookingSession({
      recipeSlug: recipe.slug,
      currentStep: bounded,
      completedSteps,
      startedAt: savedSession?.startedAt ?? new Date().toISOString(),
      completedAt:
        completedSteps.length >= recipe.instructions.length
          ? new Date().toISOString()
          : undefined,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIdx, completedSteps, recipe?.slug]);

  if (!recipe) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <h1 className="font-display text-2xl font-bold">
          {language === 'ar' ? 'الوصفة غير موجودة' : 'Recipe not found'}
        </h1>
        <Link
          href="/recipes"
          className="mt-4 inline-flex rounded-lg bg-[#262722] px-4 py-2 text-sm text-[#FAF8F3] dark:bg-[#D97757]"
        >
          {dict.home.viewAllRecipes}
        </Link>
      </div>
    );
  }

  const totalSteps = recipe.instructions.length;
  const currentStep = recipe.instructions[Math.min(stepIdx, totalSteps - 1)];
  const stepDone = completedSteps.includes(currentStep.stepNumber);
  const allDone = completedSteps.length >= totalSteps;

  const toggleStepComplete = (num: number) => {
    setCompletedSteps((prev) =>
      prev.includes(num) ? prev.filter((n) => n !== num) : [...prev, num],
    );
  };

  const handleAskChef = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chefQuestion.trim() || chefLoading) return;
    setChefLoading(true);
    setChefError(null);
    try {
      const res = await authFetch('/api/ai/chef', {
        method: 'POST',
        body: JSON.stringify({
          question: chefQuestion.trim(),
          history: [],
          inventory: workspace.inventory,
          preferences: workspace.preferences,
          activeRecipe: recipe,
          currentStepNumber: stepIdx,
          language,
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'AI Chef unavailable.');
      }
      setChefReply(data.reply);
    } catch (err) {
      setChefError(err instanceof Error ? err.message : 'Unable to ask AI Chef.');
    } finally {
      setChefLoading(false);
    }
  };

  const stepLabel = dict.cookingMode.stepOf
    .replace('{current}', String(stepIdx + 1))
    .replace('{total}', String(totalSteps));

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E8E3DA] pb-4 dark:border-[#2C2D27]">
        <div>
          <p className="text-xs font-semibold text-[#D97757]">{dict.cookingMode.title}</p>
          <h1 className="font-display mt-1 text-2xl font-bold text-[#262722] dark:text-[#F4F1EA]">
            {language === 'ar' ? recipe.titleAr : recipe.title}
          </h1>
        </div>
        <Link
          href={`/recipes/${recipe.slug}`}
          className="inline-flex min-h-[40px] items-center rounded-lg border border-[#E8E3DA] px-4 py-2 text-xs font-medium text-[#262722] hover:border-[#D97757] dark:border-[#2C2D27] dark:text-[#F4F1EA]"
        >
          {dict.cookingMode.exitCooking}
        </Link>
      </div>

      {/* Step Progress Track */}
      <div className="mt-6">
        <div className="flex items-center justify-between text-xs font-medium text-[#77766F] dark:text-[#B5B2A8]">
          <span>{stepLabel}</span>
          <span className="font-mono-tabular">
            {completedSteps.length}/{totalSteps} {dict.cookingMode.completedBadge}
          </span>
        </div>
        <div className="mt-2 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${totalSteps}, minmax(0, 1fr))` }}>
          {recipe.instructions.map((s, idx) => {
            const done = completedSteps.includes(s.stepNumber);
            const current = idx === stepIdx;
            return (
              <button
                key={s.stepNumber}
                type="button"
                aria-label={`Jump to step ${s.stepNumber}`}
                onClick={() => setStepIdx(idx)}
                className={`h-2.5 rounded-full transition-colors ${
                  done
                    ? 'bg-[#87916C]'
                    : current
                      ? 'bg-[#D97757]'
                      : 'bg-[#E8E3DA] dark:bg-[#2C2D27]'
                }`}
              />
            );
          })}
        </div>
      </div>

      {allDone && (
        <div className="mt-6 rounded-xl border border-[#87916C] bg-[#87916C]/15 p-4 text-sm font-semibold text-[#262722] dark:text-[#F4F1EA]">
          {dict.cookingMode.finishedBanner}
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Active Step Card */}
        <div className="flex flex-col justify-between rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-6 sm:p-8 lg:col-span-7 dark:border-[#2C2D27] dark:bg-[#1C1D19]">
          <div>
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono-tabular text-sm font-semibold text-[#D97757]">
                {String(currentStep.stepNumber).padStart(2, '0')} / {String(totalSteps).padStart(2, '0')}
              </span>
              <span className="font-mono-tabular text-xs text-[#77766F] dark:text-[#B5B2A8]">
                {dict.cookingMode.duration}: {currentStep.durationMinutes} {dict.recipe.min}
              </span>
            </div>

            <h2 className="font-display mt-3 text-2xl font-bold text-[#262722] dark:text-[#F4F1EA]">
              {language === 'ar' ? currentStep.titleAr : currentStep.title}
            </h2>

            <p className="mt-4 text-base leading-relaxed text-[#262722] dark:text-[#F4F1EA]">
              {language === 'ar' ? currentStep.instructionAr : currentStep.instruction}
            </p>

            {currentStep.ingredientsNeeded.length > 0 && (
              <div className="mt-6 rounded-lg border border-[#E8E3DA] bg-[#F1EDE4]/60 p-4 dark:border-[#2C2D27] dark:bg-[#23241F]">
                <p className="text-xs font-semibold text-[#77766F] dark:text-[#B5B2A8]">
                  {dict.cookingMode.ingredientsStep}
                </p>
                <p className="mt-1 text-sm font-medium text-[#262722] dark:text-[#F4F1EA]">
                  {(language === 'ar'
                    ? currentStep.ingredientsNeededAr
                    : currentStep.ingredientsNeeded
                  ).join(' · ')}
                </p>
              </div>
            )}
          </div>

          <div className="mt-8 space-y-3 border-t border-[#E8E3DA] pt-6 dark:border-[#2C2D27]">
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => toggleStepComplete(currentStep.stepNumber)}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium ${
                  stepDone
                    ? 'border-[#87916C] bg-[#87916C] text-white'
                    : 'border-[#E8E3DA] bg-[#F1EDE4] text-[#262722] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]'
                }`}
              >
                <Check className="h-4 w-4" />
                <span>{dict.cookingMode.markComplete}</span>
              </button>

              {currentStep.durationMinutes > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    addTimer(
                      recipe.slug,
                      language === 'ar' ? currentStep.titleAr : currentStep.title,
                      currentStep.durationMinutes,
                    )
                  }
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#E8E3DA] px-4 py-2 text-sm font-medium text-[#262722] hover:border-[#D97757] dark:border-[#2C2D27] dark:text-[#F4F1EA]"
                >
                  <Timer className="h-4 w-4 text-[#D97757]" />
                  <span>
                    {dict.cookingMode.startStepTimer} ({currentStep.durationMinutes}m)
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setChefModalOpen(true);
                  setChefQuestion(
                    language === 'ar'
                      ? `أنا في الخطوة ${currentStep.stepNumber} (${currentStep.titleAr}). `
                      : `I'm at step ${currentStep.stepNumber} (${currentStep.title}). `,
                  );
                }}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#E8E3DA] px-4 py-2 text-sm font-medium text-[#262722] hover:border-[#D97757] dark:border-[#2C2D27] dark:text-[#F4F1EA]"
              >
                <MessageSquare className="h-4 w-4 text-[#D97757]" />
                <span>{dict.cookingMode.askChefBtn}</span>
              </button>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={stepIdx === 0}
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E8E3DA] px-4 py-2 text-sm font-medium disabled:opacity-40 dark:border-[#2C2D27]"
              >
                <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
                <span>{dict.cookingMode.prevStep}</span>
              </button>

              <button
                type="button"
                disabled={stepIdx >= totalSteps - 1}
                onClick={() => setStepIdx((i) => Math.min(totalSteps - 1, i + 1))}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#262722] px-5 py-2 text-sm font-semibold text-[#FAF8F3] disabled:opacity-40 dark:bg-[#D97757]"
              >
                <span>{dict.cookingMode.nextStep}</span>
                <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              </button>
            </div>
          </div>
        </div>

        {/* Multi-Timer Dock (persists across step changes!) */}
        <aside className="rounded-xl border border-[#E8E3DA] bg-[#F1EDE4]/60 p-6 lg:col-span-5 dark:border-[#2C2D27] dark:bg-[#1C1D19]">
          <h2 className="font-display text-lg font-bold text-[#262722] dark:text-[#F4F1EA]">
            {dict.cookingMode.timersTitle}
          </h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const mins = Number(customMinutes);
              if (!customLabel.trim() || !Number.isFinite(mins) || mins <= 0) return;
              addTimer(recipe.slug, customLabel.trim(), mins);
              setCustomLabel('');
            }}
            className="mt-4 flex flex-col gap-2 sm:flex-row"
          >
            <input
              type="text"
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              placeholder={dict.cookingMode.timerLabelPlaceholder}
              aria-label={dict.cookingMode.timerLabelPlaceholder}
              className="min-h-[40px] flex-1 rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-xs dark:border-[#2C2D27] dark:bg-[#262722]"
            />
            <input
              type="number"
              min="1"
              max="240"
              value={customMinutes}
              onChange={(e) => setCustomMinutes(e.target.value)}
              aria-label={dict.cookingMode.timerMinutes}
              className="font-mono-tabular min-h-[40px] w-20 rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-2.5 text-xs dark:border-[#2C2D27] dark:bg-[#262722]"
            />
            <button
              type="submit"
              aria-label={dict.cookingMode.addCustomTimer}
              className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg bg-[#D97757] px-3 text-xs font-semibold text-white"
            >
              <Plus className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-5 space-y-3" data-testid="active-timers-list">
            {timers.length === 0 ? (
              <p className="text-xs text-[#77766F] dark:text-[#B5B2A8]">
                {language === 'ar'
                  ? 'لا توجد مؤقتات نشطة بعد. شغّل مؤقت الخطوة أو أضف مؤقتاً مخصصاً.'
                  : 'No timers running yet. Start a step timer or create a custom timer above.'}
              </p>
            ) : (
              timers.map((timer) => (
                <div
                  key={timer.id}
                  data-testid="timer-card"
                  className="flex items-center justify-between rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] p-3.5 dark:border-[#2C2D27] dark:bg-[#262722]"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#262722] dark:text-[#F4F1EA]">
                      {timer.label}
                    </p>
                    <p
                      data-testid="timer-clock"
                      className={`font-mono-tabular mt-0.5 text-xl font-bold ${
                        timer.remainingSeconds === 0
                          ? 'text-[#D97757]'
                          : 'text-[#262722] dark:text-[#F4F1EA]'
                      }`}
                    >
                      {formatClock(timer.remainingSeconds)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`${timer.running ? dict.cookingMode.pause : dict.cookingMode.resume} ${timer.label}`}
                      onClick={() => toggleTimer(timer.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E8E3DA] hover:border-[#D97757] dark:border-[#2C2D27]"
                    >
                      {timer.running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      aria-label={`${dict.cookingMode.reset} ${timer.label}`}
                      onClick={() => resetTimer(timer.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E8E3DA] hover:border-[#D97757] dark:border-[#2C2D27]"
                    >
                      <RotateCcw className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${timer.label}`}
                      onClick={() => removeTimer(timer.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E8E3DA] text-[#B54632] dark:border-[#2C2D27]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>

      {/* Contextual AI Chef Modal */}
      {chefModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={dict.cookingMode.askChefTitle}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-6 shadow-xl dark:border-[#2C2D27] dark:bg-[#1C1D19]">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#262722] dark:text-[#F4F1EA]">
                {dict.cookingMode.askChefTitle}
              </h3>
              <button
                type="button"
                aria-label={dict.common.close}
                onClick={() => setChefModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[#F1EDE4] dark:hover:bg-[#262722]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAskChef} className="mt-4 space-y-3">
              <textarea
                rows={3}
                value={chefQuestion}
                onChange={(e) => setChefQuestion(e.target.value)}
                aria-label={dict.chefPage.placeholder}
                className="w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] p-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
              />
              <button
                type="submit"
                disabled={chefLoading}
                className="min-h-[42px] w-full rounded-lg bg-[#D97757] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {chefLoading ? dict.chefPage.thinking : dict.chefPage.send}
              </button>
            </form>

            {chefError && (
              <p className="mt-3 rounded-lg border border-[#B54632]/40 bg-[#B54632]/10 p-3 text-xs text-[#B54632]">
                {chefError}
              </p>
            )}

            {chefReply && (
              <div className="mt-4 max-h-60 overflow-y-auto rounded-lg border border-[#E8E3DA] bg-[#F1EDE4]/70 p-4 text-sm dark:border-[#2C2D27] dark:bg-[#23241F]">
                <div className="prose prose-sm max-w-none dark:prose-invert">
                  <Markdown>{chefReply}</Markdown>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
