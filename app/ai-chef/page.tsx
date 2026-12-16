'use client';

import React, { useState } from 'react';
import Markdown from 'react-markdown';
import { Send } from 'lucide-react';
import { useZesta } from '@/components/ZestaProvider';
import { authFetch } from '@/lib/firebase';

export default function AiChefPage() {
  const { workspace, allRecipes, language, dict, appendChefTurn, clearChefMessages } = useZesta();
  const [selectedSlug, setSelectedSlug] = useState<string>('');
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeRecipe = allRecipes.find((r) => r.slug === selectedSlug) ?? null;

  const sendQuestion = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || loading) return;
    setLoading(true);
    setError(null);
    setQuestion('');
    try {
      const res = await authFetch('/api/ai/chef', {
        method: 'POST',
        body: JSON.stringify({
          question: clean,
          history: workspace.chefMessages.slice(-8).map((m) => ({
            role: m.role,
            content: m.content,
          })),
          inventory: workspace.inventory,
          preferences: workspace.preferences,
          activeRecipe,
          language,
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'AI Chef could not answer.');
      }
      appendChefTurn(clean, data.reply, activeRecipe?.slug);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Chef.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-3 border-b border-[#E8E3DA] pb-6 sm:flex-row sm:items-end sm:justify-between dark:border-[#2C2D27]">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#262722] dark:text-[#F4F1EA]">
            {dict.chefPage.title}
          </h1>
          <p className="mt-2 text-sm text-[#77766F] dark:text-[#B5B2A8]">
            {dict.chefPage.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={clearChefMessages}
          className="self-start rounded-lg border border-[#E8E3DA] px-3.5 py-2 text-xs font-medium text-[#262722] hover:border-[#D97757] dark:border-[#2C2D27] dark:text-[#F4F1EA]"
        >
          {dict.chefPage.clearChat}
        </button>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Context Sidebar */}
        <aside className="space-y-5 rounded-xl border border-[#E8E3DA] bg-[#F1EDE4]/60 p-5 lg:col-span-4 dark:border-[#2C2D27] dark:bg-[#1C1D19]">
          <h2 className="font-display text-lg font-semibold text-[#262722] dark:text-[#F4F1EA]">
            {dict.chefPage.contextLabel}
          </h2>

          <div>
            <label htmlFor="chef-recipe-select" className="mb-1.5 block text-xs font-medium">
              {language === 'ar' ? 'الوصفة الحالية (اختياري)' : 'Active recipe (optional)'}
            </label>
            <select
              id="chef-recipe-select"
              value={selectedSlug}
              onChange={(e) => setSelectedSlug(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
            >
              <option value="">{language === 'ar' ? 'بدون وصفة محددة' : 'General kitchen advice'}</option>
              {allRecipes.map((r) => (
                <option key={r.slug} value={r.slug}>
                  {language === 'ar' ? r.titleAr : r.title}
                </option>
              ))}
            </select>
          </div>

          <div className="border-t border-[#E8E3DA] pt-4 text-xs text-[#77766F] dark:border-[#2C2D27] dark:text-[#B5B2A8]">
            <p className="font-semibold text-[#262722] dark:text-[#F4F1EA]">
              {dict.nav.fridge} ({workspace.inventory.length})
            </p>
            <p className="mt-1">
              {workspace.inventory.map((i) => (language === 'ar' ? i.nameAr || i.name : i.name)).join(', ') || '—'}
            </p>
          </div>

          <div className="border-t border-[#E8E3DA] pt-4 dark:border-[#2C2D27]">
            <p className="mb-2 text-xs font-semibold text-[#262722] dark:text-[#F4F1EA]">
              {language === 'ar' ? 'أسئلة سريعة' : 'Quick questions'}
            </p>
            <div className="flex flex-col gap-2">
              {dict.chefPage.quickPrompts.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => sendQuestion(qp)}
                  className="rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 py-2 text-start text-xs text-[#262722] hover:border-[#D97757] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]"
                >
                  {qp}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Chat Stream */}
        <div className="flex flex-col justify-between rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-5 lg:col-span-8 dark:border-[#2C2D27] dark:bg-[#1C1D19]">
          <div className="max-h-[520px] min-h-[340px] space-y-4 overflow-y-auto pe-1">
            {workspace.chefMessages.length === 0 ? (
              <div className="py-12 text-center text-sm text-[#77766F] dark:text-[#B5B2A8]">
                {dict.chefPage.subtitle}
              </div>
            ) : (
              workspace.chefMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-xl p-4 text-sm ${
                    msg.role === 'user'
                      ? 'ms-8 bg-[#262722] text-[#FAF8F3] dark:bg-[#D97757]'
                      : 'me-8 border border-[#E8E3DA] bg-[#F1EDE4]/60 text-[#262722] dark:border-[#2C2D27] dark:bg-[#23241F] dark:text-[#F4F1EA]'
                  }`}
                >
                  <div className="prose prose-sm max-w-none dark:prose-invert">
                    <Markdown>{msg.content}</Markdown>
                  </div>
                </div>
              ))
            )}
            {loading && (
              <div className="text-xs font-medium text-[#D97757]">{dict.chefPage.thinking}</div>
            )}
          </div>

          {error && (
            <div className="mt-3 rounded-lg border border-[#B54632]/40 bg-[#B54632]/10 px-3 py-2 text-xs text-[#B54632]">
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion(question);
            }}
            className="mt-4 flex gap-2 border-t border-[#E8E3DA] pt-4 dark:border-[#2C2D27]"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={dict.chefPage.placeholder}
              aria-label={dict.chefPage.placeholder}
              className="min-h-[44px] flex-1 rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-4 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#D97757] px-5 py-2 text-sm font-semibold text-[#FAF8F3] hover:bg-[#C66647] disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              <span>{dict.chefPage.send}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
