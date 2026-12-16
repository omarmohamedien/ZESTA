'use client';

import React, { useMemo, useState } from 'react';
import { Check, Plus, ShoppingBasket, Trash2 } from 'lucide-react';
import { useZesta } from '@/components/ZestaProvider';
import { CATEGORY_LABELS } from '@/lib/i18n';
import type { IngredientCategory, ShoppingListItem } from '@/lib/types';

const CATEGORIES = Object.keys(CATEGORY_LABELS) as IngredientCategory[];

export default function ShoppingListPage() {
  const {
    workspace,
    language,
    dict,
    addMissingToShoppingList,
    toggleShoppingItem,
    removeShoppingItem,
    clearPurchasedShoppingItems,
    movePurchasedToFridge,
  } = useZesta();

  const [itemName, setItemName] = useState('');
  const [qty, setQty] = useState('1');
  const [unit, setUnit] = useState('pcs');
  const [category, setCategory] = useState<IngredientCategory>('Other');
  const [confirmMoveOpen, setConfirmMoveOpen] = useState(false);
  const [movedNotice, setMovedNotice] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const map = new Map<IngredientCategory, ShoppingListItem[]>();
    for (const item of workspace.shoppingList) {
      const arr = map.get(item.category) ?? [];
      arr.push(item);
      map.set(item.category, arr);
    }
    return Array.from(map.entries());
  }, [workspace.shoppingList]);

  const purchasedCount = workspace.shoppingList.filter((i) => i.purchased).length;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = itemName.trim();
    const qtyNum = Number(qty);
    if (!clean || !Number.isFinite(qtyNum) || qtyNum <= 0) return;
    addMissingToShoppingList([
      {
        ingredientName: clean,
        quantity: qtyNum,
        unit: unit.trim() || 'pcs',
        category,
      },
    ]);
    setItemName('');
    setQty('1');
  };

  const handleConfirmMove = async () => {
    const moved = await movePurchasedToFridge();
    setConfirmMoveOpen(false);
    if (moved > 0) {
      setMovedNotice(
        language === 'ar'
          ? `تم نقل ${moved} عناصر إلى الثلاجة الذكية.`
          : `Moved ${moved} purchased item(s) to Smart Fridge.`,
      );
      window.setTimeout(() => setMovedNotice(null), 3500);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4 border-b border-[#E8E3DA] pb-6 sm:flex-row sm:items-end sm:justify-between dark:border-[#2C2D27]">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#262722] dark:text-[#F4F1EA]">
            {dict.shoppingPage.title}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#77766F] dark:text-[#B5B2A8]">
            {dict.shoppingPage.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {purchasedCount > 0 && (
            <>
              <button
                type="button"
                onClick={() => setConfirmMoveOpen(true)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#87916C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#76805D]"
              >
                <ShoppingBasket className="h-4 w-4" />
                <span>
                  {dict.shoppingPage.movePurchased} ({purchasedCount})
                </span>
              </button>
              <button
                type="button"
                onClick={clearPurchasedShoppingItems}
                className="inline-flex min-h-[42px] items-center rounded-lg border border-[#E8E3DA] px-3.5 py-2 text-xs font-medium text-[#262722] dark:border-[#2C2D27] dark:text-[#F4F1EA]"
              >
                {dict.shoppingPage.clearCompleted}
              </button>
            </>
          )}
        </div>
      </div>

      {movedNotice && (
        <div className="mt-4 rounded-lg border border-[#87916C] bg-[#87916C]/15 px-4 py-3 text-sm font-medium">
          {movedNotice}
        </div>
      )}

      {/* Manual Add Form */}
      <form
        onSubmit={handleAdd}
        className="mt-6 grid gap-3 rounded-xl border border-[#E8E3DA] bg-[#F1EDE4]/60 p-4 sm:grid-cols-12 dark:border-[#2C2D27] dark:bg-[#1C1D19]"
      >
        <input
          type="text"
          value={itemName}
          onChange={(e) => setItemName(e.target.value)}
          placeholder={dict.shoppingPage.addPlaceholder}
          aria-label={dict.shoppingPage.addPlaceholder}
          className="min-h-[42px] rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm sm:col-span-5 dark:border-[#2C2D27] dark:bg-[#262722]"
        />
        <input
          type="number"
          step="any"
          min="0.1"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          aria-label={dict.fridgePage.fields.quantity}
          className="font-mono-tabular min-h-[42px] rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm sm:col-span-2 dark:border-[#2C2D27] dark:bg-[#262722]"
        />
        <input
          type="text"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          aria-label={dict.fridgePage.fields.unit}
          className="min-h-[42px] rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm sm:col-span-2 dark:border-[#2C2D27] dark:bg-[#262722]"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as IngredientCategory)}
          aria-label={dict.fridgePage.fields.category}
          className="min-h-[42px] rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm sm:col-span-3 dark:border-[#2C2D27] dark:bg-[#262722]"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c][language]}
            </option>
          ))}
        </select>

        <button
          type="submit"
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-[#D97757] px-4 py-2 text-sm font-semibold text-white sm:col-span-12"
        >
          <Plus className="h-4 w-4" />
          <span>{dict.shoppingPage.addItem}</span>
        </button>
      </form>

      {/* Grouped Items */}
      {grouped.length === 0 ? (
        <div className="mt-8 rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-10 text-center text-sm text-[#77766F] dark:border-[#2C2D27] dark:bg-[#1C1D19] dark:text-[#B5B2A8]">
          {dict.shoppingPage.empty}
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          {grouped.map(([cat, items]) => (
            <section
              key={cat}
              className="rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-5 dark:border-[#2C2D27] dark:bg-[#1C1D19]"
            >
              <h2 className="font-display text-lg font-semibold text-[#262722] dark:text-[#F4F1EA]">
                {CATEGORY_LABELS[cat][language]}
              </h2>
              <ul className="mt-3 divide-y divide-[#E8E3DA] dark:divide-[#2C2D27]">
                {items.map((item) => (
                  <li key={item.id} className="flex items-center justify-between py-3">
                    <label className="flex cursor-pointer items-center gap-3 text-sm">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={item.purchased}
                        aria-label={`${dict.shoppingPage.purchased} ${item.ingredientName}`}
                        onClick={() => toggleShoppingItem(item.id)}
                        className={`flex h-5 w-5 items-center justify-center rounded border ${
                          item.purchased
                            ? 'border-[#87916C] bg-[#87916C] text-white'
                            : 'border-[#77766F]'
                        }`}
                      >
                        {item.purchased && <Check className="h-3.5 w-3.5" />}
                      </button>
                      <span
                        className={
                          item.purchased
                            ? 'line-through text-[#77766F]'
                            : 'font-medium text-[#262722] dark:text-[#F4F1EA]'
                        }
                      >
                        {language === 'ar'
                          ? item.ingredientNameAr || item.ingredientName
                          : item.ingredientName}
                      </span>
                    </label>

                    <div className="flex items-center gap-3">
                      <span className="font-mono-tabular text-xs font-semibold text-[#77766F]">
                        {item.quantity} {item.unit}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${item.ingredientName}`}
                        onClick={() => removeShoppingItem(item.id)}
                        className="text-[#B54632] hover:opacity-80"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {/* Explicit Purchase Confirmation Modal */}
      {confirmMoveOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={dict.shoppingPage.confirmMoveTitle}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-6 shadow-xl dark:border-[#2C2D27] dark:bg-[#1C1D19]">
            <h3 className="font-display text-lg font-bold">{dict.shoppingPage.confirmMoveTitle}</h3>
            <p className="mt-2 text-sm text-[#77766F] dark:text-[#B5B2A8]">
              {dict.shoppingPage.confirmMoveBody}
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmMoveOpen(false)}
                className="min-h-[40px] rounded-lg border border-[#E8E3DA] px-4 py-2 text-xs font-medium dark:border-[#2C2D27]"
              >
                {dict.fridgePage.cancel}
              </button>
              <button
                type="button"
                onClick={handleConfirmMove}
                className="min-h-[40px] rounded-lg bg-[#87916C] px-4 py-2 text-xs font-semibold text-white"
              >
                {dict.shoppingPage.confirmMoveBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
