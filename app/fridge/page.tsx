'use client';

import React, { useMemo, useRef, useState } from 'react';
import { Camera, Check, Edit2, ListChecks, Plus, Search, Trash2, Upload } from 'lucide-react';
import { useZesta } from '@/components/ZestaProvider';
import { authFetch } from '@/lib/firebase';
import { CATEGORY_LABELS, STORAGE_LABELS } from '@/lib/i18n';
import { assessExpiration } from '@/lib/recipe-engine';
import type {
  FridgePhotoGateDecision,
  FridgeScanItem,
  FridgeScanResult,
  IngredientCategory,
  IngredientTriageDecision,
  InventoryItem,
  StorageLocation,
} from '@/lib/types';

const CATEGORIES = Object.keys(CATEGORY_LABELS) as IngredientCategory[];
const LOCATIONS: StorageLocation[] = ['refrigerator', 'freezer', 'pantry', 'other'];

async function compressImageToBase64(file: File): Promise<{ base64Data: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const maxDim = 1280;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const mimeType = 'image/jpeg';
        const dataUrl = canvas.toDataURL(mimeType, 0.82);
        const base64Data = dataUrl.split(',')[1] ?? '';
        resolve({ base64Data, mimeType });
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

export default function SmartFridgePage() {
  const {
    workspace,
    language,
    dict,
    addInventoryItem,
    addManyInventoryItems,
    updateInventoryItem,
    removeInventoryItem,
  } = useZesta();

  // Manual entry state
  const [name, setName] = useState('');
  const [category, setCategory] = useState<IngredientCategory>('Vegetables');
  const [quantity, setQuantity] = useState<string>('1');
  const [unit, setUnit] = useState('pcs');
  const [storageLocation, setStorageLocation] = useState<StorageLocation>('refrigerator');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [expirationDate, setExpirationDate] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Filters & editing
  const [search, setSearch] = useState('');
  const [filterLocation, setFilterLocation] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editQty, setEditQty] = useState<string>('');

  // Decision AI state (triage + multimodal photo gate)
  const [triageLoading, setTriageLoading] = useState(false);
  const [triageResult, setTriageResult] = useState<IngredientTriageDecision | null>(null);
  const [triageError, setTriageError] = useState<string | null>(null);
  const [photoGateLoading, setPhotoGateLoading] = useState(false);
  const [photoGate, setPhotoGate] = useState<FridgePhotoGateDecision | null>(null);

  // AI Scanner state
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanPayload, setScanPayload] = useState<{ base64Data: string; mimeType: string } | null>(null);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<FridgeScanResult | null>(null);
  const [confirmedNames, setConfirmedNames] = useState<Record<string, boolean>>({});
  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const handleAutoClassify = async () => {
    const cleanName = name.trim();
    if (!cleanName || triageLoading) return;
    setTriageLoading(true);
    setTriageError(null);
    try {
      const res = await authFetch('/api/ai/decision', {
        method: 'POST',
        body: JSON.stringify({ mode: 'triage_ingredient', name: cleanName, notes: notes.trim() || undefined }),
      });
      const data = (await res.json()) as { decision?: IngredientTriageDecision; error?: string };
      if (!res.ok || !data.decision) {
        throw new Error(data.error || 'Could not auto-classify ingredient.');
      }
      setCategory(data.decision.category);
      setStorageLocation(data.decision.storageLocation);
      setTriageResult(data.decision);
    } catch (err) {
      setTriageError(err instanceof Error ? err.message : 'Auto-classification unavailable.');
    } finally {
      setTriageLoading(false);
    }
  };

  const handlePhotoGateCheck = async () => {
    if (!scanPayload || photoGateLoading) return;
    setPhotoGateLoading(true);
    setScanError(null);
    try {
      const res = await authFetch('/api/ai/decision', {
        method: 'POST',
        body: JSON.stringify({ mode: 'photo_gate', ...scanPayload }),
      });
      const data = (await res.json()) as { gate?: FridgePhotoGateDecision; error?: string };
      if (!res.ok || !data.gate) {
        throw new Error(data.error || 'Photo safety gate failed.');
      }
      setPhotoGate(data.gate);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Photo check unavailable.');
    } finally {
      setPhotoGateLoading(false);
    }
  };

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const qtyNum = Number(quantity);
    if (!cleanName) {
      setFormError(language === 'ar' ? 'يرجى إدخال اسم المكون.' : 'Please enter an ingredient name.');
      return;
    }
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setFormError(language === 'ar' ? 'يرجى إدخال كمية صحيحة أكبر من صفر.' : 'Quantity must be greater than 0.');
      return;
    }
    setFormError(null);
    await addInventoryItem({
      name: cleanName,
      category,
      quantity: qtyNum,
      unit: unit.trim() || 'pcs',
      storageLocation,
      purchaseDate: purchaseDate || undefined,
      expirationDate: expirationDate || undefined,
      notes: notes.trim() || undefined,
    });
    setName('');
    setQuantity('1');
    setExpirationDate('');
    setNotes('');
    setTriageResult(null);
    setTriageError(null);
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError(null);
    setScanResult(null);
    setPhotoGate(null);

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setScanError(
        language === 'ar'
          ? 'صيغة غير مدعومة. استخدم JPEG أو PNG أو WebP.'
          : 'Unsupported file format. Please choose JPEG, PNG, or WebP.',
      );
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setScanError(
        language === 'ar' ? 'حجم الصورة كبير جداً (الحد 10 ميجابايت).' : 'Image exceeds 10 MB limit.',
      );
      return;
    }

    try {
      const compressed = await compressImageToBase64(file);
      setScanPayload(compressed);
      setPreviewUrl(`data:${compressed.mimeType};base64,${compressed.base64Data}`);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Failed preparing image.');
    }
  };

  const openCamera = async () => {
    setScanError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraOpen(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setScanError(
        language === 'ar'
          ? 'تعذر الوصول للكاميرا. يمكنك رفع صورة من جهازك أو الإضافة يدوياً.'
          : 'Camera permission unavailable. You can upload a photo or add items manually.',
      );
    }
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOpen(false);
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    const base64Data = dataUrl.split(',')[1] ?? '';
    setScanPayload({ base64Data, mimeType: 'image/jpeg' });
    setPreviewUrl(dataUrl);
    stopCamera();
  };

  const analyzePhoto = async () => {
    if (!scanPayload) return;
    setScanLoading(true);
    setScanError(null);
    try {
      const res = await authFetch('/api/ai/fridge-scan', {
        method: 'POST',
        body: JSON.stringify({ ...scanPayload, language }),
      });
      const data = (await res.json()) as { result?: FridgeScanResult; error?: string };
      if (!res.ok || !data.result) {
        throw new Error(data.error || 'AI fridge scan failed.');
      }
      setScanResult(data.result);
      // High-confidence items default selected for user review; uncertain items ALWAYS require explicit user check
      const initialChecks: Record<string, boolean> = {};
      for (const item of data.result.highConfidence) {
        initialChecks[`high:${item.name}`] = true;
      }
      for (const item of data.result.uncertain) {
        initialChecks[`uncertain:${item.name}`] = false;
      }
      setConfirmedNames(initialChecks);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Unable to analyze photo.');
    } finally {
      setScanLoading(false);
    }
  };

  const confirmScannedItems = async () => {
    if (!scanResult) return;
    const selected: Array<Omit<InventoryItem, 'id'>> = [];
    const pick = (item: FridgeScanItem, key: string) => {
      if (!confirmedNames[key]) return;
      selected.push({
        name: item.name,
        nameAr: item.nameAr,
        category: item.category,
        quantity: 1,
        unit: 'pcs',
        storageLocation: item.suggestedStorageLocation,
        notes: language === 'ar' ? 'تمت إضافته عبر مسح الصورة' : 'Added via photo scan review',
      });
    };
    scanResult.highConfidence.forEach((it) => pick(it, `high:${it.name}`));
    scanResult.uncertain.forEach((it) => pick(it, `uncertain:${it.name}`));

    if (selected.length > 0) {
      await addManyInventoryItems(selected);
    }
    setScanResult(null);
    setPreviewUrl(null);
    setScanPayload(null);
  };

  const expirationAlerts = useMemo(() => {
    return workspace.inventory
      .map((item) => ({ item, assessment: assessExpiration(item.expirationDate) }))
      .filter((entry) => entry.assessment.status !== 'fresh' && entry.assessment.status !== 'no_date');
  }, [workspace.inventory]);

  const filteredInventory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspace.inventory.filter((item) => {
      if (filterLocation !== 'all' && item.storageLocation !== filterLocation) return false;
      if (filterCategory !== 'all' && item.category !== filterCategory) return false;
      if (q) {
        const hay = `${item.name} ${item.nameAr ?? ''} ${item.notes ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [workspace.inventory, search, filterLocation, filterCategory]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="border-b border-[#E8E3DA] pb-6 dark:border-[#2C2D27]">
        <h1 className="font-display text-3xl font-bold text-[#262722] dark:text-[#F4F1EA]">
          {dict.fridgePage.title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#77766F] dark:text-[#B5B2A8]">
          {dict.fridgePage.subtitle}
        </p>
      </div>

      {/* Expiration Intelligence */}
      {expirationAlerts.length > 0 && (
        <div className="mt-6 rounded-xl border border-[#D97757]/40 bg-[#F1EDE4] p-5 dark:border-[#D97757]/30 dark:bg-[#23241F]">
          <p className="text-sm font-semibold text-[#D97757]">{dict.fridgePage.expiringBannerTitle}</p>
          <p className="mt-1 text-xs text-[#77766F] dark:text-[#B5B2A8]">
            {dict.fridgePage.expiringGuidance}
          </p>
          <div className="mt-3 flex flex-wrap gap-3 text-xs">
            {expirationAlerts.map(({ item, assessment }) => {
              const statusLabel =
                assessment.status === 'expired'
                  ? dict.fridgePage.expired
                  : assessment.status === 'expires_today'
                    ? dict.fridgePage.expiresToday
                    : dict.fridgePage.expiringSoon;
              return (
                <span key={item.id} className="font-medium text-[#262722] dark:text-[#F4F1EA]">
                  {language === 'ar' ? item.nameAr || item.name : item.name} ({statusLabel})
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Manual Entry + AI Vision Scanner */}
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Manual Ingredient Form */}
        <form
          onSubmit={handleManualAdd}
          className="rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-6 lg:col-span-6 dark:border-[#2C2D27] dark:bg-[#1C1D19]"
        >
          <h2 className="font-display text-xl font-semibold text-[#262722] dark:text-[#F4F1EA]">
            {dict.fridgePage.addTitle}
          </h2>

          {formError && (
            <p className="mt-3 rounded-lg border border-[#B54632]/40 bg-[#B54632]/10 px-3 py-2 text-xs text-[#B54632]">
              {formError}
            </p>
          )}

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="ing-name" className="mb-1 block text-xs font-medium text-[#262722] dark:text-[#F4F1EA]">
                {dict.fridgePage.fields.name}
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="ing-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (triageResult) setTriageResult(null);
                  }}
                  placeholder={language === 'ar' ? 'مثال: صدور دجاج' : 'e.g., Chicken Breast'}
                  className="min-h-[42px] min-w-0 flex-1 rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
                />
                <button
                  type="button"
                  disabled={!name.trim() || triageLoading}
                  onClick={handleAutoClassify}
                  className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-lg border border-[#E8E3DA] bg-[#F1EDE4] px-3 text-xs font-semibold text-[#262722] hover:border-[#D97757] disabled:opacity-50 dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]"
                >
                  <ListChecks className="h-3.5 w-3.5 text-[#D97757]" />
                  <span>
                    {triageLoading
                      ? dict.fridgePage.fields.classifying
                      : dict.fridgePage.fields.autoClassifyBtn}
                  </span>
                </button>
              </div>
              {triageError && (
                <p className="mt-1.5 text-xs text-[#B54632]">{triageError}</p>
              )}
              {triageResult && (
                <p data-testid="triage-result" className="mt-2 text-xs text-[#77766F] dark:text-[#B5B2A8]">
                  <span className="font-semibold text-[#87916C] dark:text-[#A4B084]">
                    {CATEGORY_LABELS[triageResult.category][language]}
                  </span>{' '}
                  ({Math.round(triageResult.categoryConfidence * 100)}%) ·{' '}
                  {STORAGE_LABELS[triageResult.storageLocation][language]} ·{' '}
                  {triageResult.needsColdChain
                    ? dict.fridgePage.coldChainRequired
                    : dict.fridgePage.shelfStable}{' '}
                  ·{' '}
                  <span className="font-mono-tabular font-semibold text-[#D97757]">
                    {dict.fridgePage.perishability} {triageResult.perishabilityScore}/100
                  </span>
                </p>
              )}
            </div>

            <div>
              <label htmlFor="ing-cat" className="mb-1 block text-xs font-medium">
                {dict.fridgePage.fields.category}
              </label>
              <select
                id="ing-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as IngredientCategory)}
                className="min-h-[42px] w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c][language]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ing-loc" className="mb-1 block text-xs font-medium">
                {dict.fridgePage.fields.location}
              </label>
              <select
                id="ing-loc"
                value={storageLocation}
                onChange={(e) => setStorageLocation(e.target.value as StorageLocation)}
                className="min-h-[42px] w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
              >
                {LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {STORAGE_LABELS[loc][language]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ing-qty" className="mb-1 block text-xs font-medium">
                {dict.fridgePage.fields.quantity}
              </label>
              <input
                id="ing-qty"
                type="number"
                step="any"
                min="0.1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="font-mono-tabular min-h-[42px] w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
              />
            </div>

            <div>
              <label htmlFor="ing-unit" className="mb-1 block text-xs font-medium">
                {dict.fridgePage.fields.unit}
              </label>
              <input
                id="ing-unit"
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="g, ml, pcs, cloves"
                className="min-h-[42px] w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
              />
            </div>

            <div>
              <label htmlFor="ing-purchase" className="mb-1 block text-xs font-medium">
                {dict.fridgePage.fields.purchaseDate}
              </label>
              <input
                id="ing-purchase"
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
              />
            </div>

            <div>
              <label htmlFor="ing-exp" className="mb-1 block text-xs font-medium">
                {dict.fridgePage.fields.expirationDate}
              </label>
              <input
                id="ing-exp"
                type="date"
                value={expirationDate}
                onChange={(e) => setExpirationDate(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="ing-notes" className="mb-1 block text-xs font-medium">
                {dict.fridgePage.fields.notes}
              </label>
              <input
                id="ing-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#262722] px-4 py-2.5 text-sm font-semibold text-[#FAF8F3] hover:bg-[#3A3B34] dark:bg-[#D97757] dark:hover:bg-[#C66647]"
          >
            <Plus className="h-4 w-4" />
            <span>{dict.fridgePage.fields.addBtn}</span>
          </button>
        </form>

        {/* AI Fridge Scanner */}
        <div className="rounded-xl border border-[#E8E3DA] bg-[#F1EDE4]/60 p-6 lg:col-span-6 dark:border-[#2C2D27] dark:bg-[#1C1D19]">
          <h2 className="font-display text-xl font-semibold text-[#262722] dark:text-[#F4F1EA]">
            {dict.fridgePage.scannerTitle}
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#77766F] dark:text-[#B5B2A8]">
            {dict.fridgePage.scannerHint}
          </p>

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={openCamera}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-4 py-2 text-sm font-medium text-[#262722] hover:border-[#D97757] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]"
            >
              <Camera className="h-4 w-4 text-[#D97757]" />
              <span>{dict.fridgePage.cameraBtn}</span>
            </button>

            <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-4 py-2 text-sm font-medium text-[#262722] hover:border-[#D97757] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]">
              <Upload className="h-4 w-4 text-[#87916C]" />
              <span>{dict.fridgePage.uploadBtn}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFilePick}
                className="sr-only"
              />
            </label>
          </div>

          {cameraOpen && (
            <div className="mt-4 space-y-3 rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] p-3 dark:border-[#2C2D27] dark:bg-[#262722]">
              <video ref={videoRef} autoPlay playsInline className="aspect-video w-full rounded bg-black object-cover" />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={capturePhoto}
                  className="rounded-lg bg-[#D97757] px-4 py-2 text-xs font-semibold text-white"
                >
                  {language === 'ar' ? 'التقاط صورة' : 'Capture Frame'}
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="rounded-lg border border-[#E8E3DA] px-4 py-2 text-xs font-medium"
                >
                  {dict.fridgePage.cancel}
                </button>
              </div>
            </div>
          )}

          {previewUrl && !cameraOpen && (
            <div className="mt-4 space-y-3">
              <img
                src={previewUrl}
                alt="Selected refrigerator preview"
                className="max-h-48 w-full rounded-lg border border-[#E8E3DA] object-cover dark:border-[#2C2D27]"
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={scanLoading}
                  onClick={analyzePhoto}
                  className="min-h-[42px] w-full rounded-lg bg-[#D97757] px-4 py-2 text-sm font-semibold text-[#FAF8F3] hover:bg-[#C66647] disabled:opacity-60"
                >
                  {scanLoading ? dict.fridgePage.analyzing : dict.fridgePage.analyzeBtn}
                </button>
                <button
                  type="button"
                  disabled={photoGateLoading}
                  onClick={handlePhotoGateCheck}
                  className="min-h-[42px] w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-4 py-2 text-xs font-semibold text-[#262722] hover:border-[#D97757] disabled:opacity-60 dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]"
                >
                  {photoGateLoading ? dict.fridgePage.photoGateChecking : dict.fridgePage.photoGateBtn}
                </button>
              </div>
              {photoGate && (
                <div className="rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3.5 py-2.5 text-xs text-[#262722] dark:border-[#2C2D27] dark:bg-[#262722] dark:text-[#F4F1EA]">
                  <span className={photoGate.containsFood ? 'font-semibold text-[#87916C]' : 'font-semibold text-[#B54632]'}>
                    {language === 'ar' ? 'طعام مرئي' : 'Food detected'}: {Math.round(photoGate.containsFoodProbability * 100)}%
                  </span>{' '}
                  ·{' '}
                  <span className={photoGate.spoilageFlagged ? 'text-[#B54632] font-semibold' : ''}>
                    {language === 'ar' ? 'مؤشر التلف' : 'Spoilage signal'}: {Math.round(photoGate.spoilageRiskProbability * 100)}%
                  </span>{' '}
                  ·{' '}
                  <span className="font-mono-tabular font-semibold text-[#D97757]">
                    {language === 'ar' ? 'المخزون' : 'Stock'}: {photoGate.stockScore}/100
                  </span>
                </div>
              )}
            </div>
          )}

          {scanError && (
            <div className="mt-4 rounded-lg border border-[#B54632]/40 bg-[#B54632]/10 p-3 text-xs text-[#B54632]">
              {scanError}
            </div>
          )}

          {scanResult && (
            <div className="mt-4 space-y-4 rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] p-4 dark:border-[#2C2D27] dark:bg-[#262722]">
              {scanResult.highConfidence.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-[#87916C]">{dict.fridgePage.highConfidenceTitle}</p>
                  <div className="mt-2 space-y-1.5">
                    {scanResult.highConfidence.map((item) => (
                      <label key={item.name} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={Boolean(confirmedNames[`high:${item.name}`])}
                          onChange={(e) =>
                            setConfirmedNames((prev) => ({ ...prev, [`high:${item.name}`]: e.target.checked }))
                          }
                        />
                        <span>{language === 'ar' ? item.nameAr : item.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {scanResult.uncertain.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-[#D97757]">{dict.fridgePage.uncertainTitle}</p>
                  <div className="mt-2 space-y-1.5">
                    {scanResult.uncertain.map((item) => (
                      <label key={item.name} className="flex items-start gap-2 text-sm">
                        <input
                          type="checkbox"
                          className="mt-1"
                          checked={Boolean(confirmedNames[`uncertain:${item.name}`])}
                          onChange={(e) =>
                            setConfirmedNames((prev) => ({
                              ...prev,
                              [`uncertain:${item.name}`]: e.target.checked,
                            }))
                          }
                        />
                        <span>
                          {language === 'ar' ? item.nameAr : item.name}{' '}
                          <span className="text-xs text-[#77766F]">
                            ({language === 'ar' ? item.reasonAr : item.reason})
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {scanResult.unrecognized.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-[#77766F]">{dict.fridgePage.unrecognizedTitle}</p>
                  <p className="mt-1 text-xs text-[#77766F]">{scanResult.unrecognized.join(', ')}</p>
                </div>
              )}

              <button
                type="button"
                onClick={confirmScannedItems}
                className="min-h-[40px] w-full rounded-lg bg-[#262722] px-4 py-2 text-xs font-semibold text-[#FAF8F3] dark:bg-[#D97757]"
              >
                {dict.fridgePage.confirmSelected}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Inventory Filter & List */}
      <div className="mt-10 rounded-xl border border-[#E8E3DA] bg-[#FAF8F3] p-6 dark:border-[#2C2D27] dark:bg-[#1C1D19]">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77766F]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={dict.fridgePage.searchPlaceholder}
              aria-label={dict.fridgePage.searchPlaceholder}
              className="min-h-[42px] w-full rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] ps-9 pe-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
            />
          </div>

          <select
            aria-label={dict.fridgePage.allLocations}
            value={filterLocation}
            onChange={(e) => setFilterLocation(e.target.value)}
            className="min-h-[42px] rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
          >
            <option value="all">{dict.fridgePage.allLocations}</option>
            {LOCATIONS.map((loc) => (
              <option key={loc} value={loc}>
                {STORAGE_LABELS[loc][language]}
              </option>
            ))}
          </select>

          <select
            aria-label={dict.fridgePage.allCategories}
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="min-h-[42px] rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] px-3 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
          >
            <option value="all">{dict.fridgePage.allCategories}</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c][language]}
              </option>
            ))}
          </select>
        </div>

        {filteredInventory.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#77766F] dark:text-[#B5B2A8]">
            {dict.fridgePage.empty}
          </p>
        ) : (
          <ul className="mt-5 divide-y divide-[#E8E3DA] dark:divide-[#2C2D27]">
            {filteredInventory.map((item) => {
              const exp = assessExpiration(item.expirationDate);
              const isEditing = editingId === item.id;
              return (
                <li
                  key={item.id}
                  className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#262722] dark:text-[#F4F1EA]">
                        {language === 'ar' ? item.nameAr || item.name : item.name}
                      </span>
                      <span className="text-xs text-[#77766F] dark:text-[#B5B2A8]">
                        {CATEGORY_LABELS[item.category][language]} · {STORAGE_LABELS[item.storageLocation][language]}
                      </span>
                      {exp.status === 'expiring_soon' && (
                        <span className="text-xs font-semibold text-[#D97757]">
                          · {dict.fridgePage.expiringSoon} ({item.expirationDate})
                        </span>
                      )}
                      {exp.status === 'expires_today' && (
                        <span className="text-xs font-semibold text-[#D97757]">
                          · {dict.fridgePage.expiresToday}
                        </span>
                      )}
                      {exp.status === 'expired' && (
                        <span className="text-xs font-semibold text-[#B54632]">
                          · {dict.fridgePage.expired}
                        </span>
                      )}
                    </div>
                    {item.notes && (
                      <p className="mt-0.5 text-xs text-[#77766F] dark:text-[#B5B2A8]">{item.notes}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isEditing ? (
                      <>
                        <input
                          type="number"
                          step="any"
                          min="0.1"
                          value={editQty}
                          onChange={(e) => setEditQty(e.target.value)}
                          aria-label={`Quantity for ${item.name}`}
                          className="font-mono-tabular w-24 rounded-lg border border-[#E8E3DA] px-2.5 py-1.5 text-sm dark:border-[#2C2D27] dark:bg-[#262722]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const val = Number(editQty);
                            if (val > 0) updateInventoryItem(item.id, { quantity: val });
                            setEditingId(null);
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#87916C] px-3 py-1.5 text-xs font-medium text-white"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{dict.fridgePage.save}</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="font-mono-tabular min-w-[68px] text-sm font-semibold text-[#262722] dark:text-[#F4F1EA]">
                          {item.quantity} {item.unit}
                        </span>
                        <button
                          type="button"
                          aria-label={`${dict.fridgePage.edit} ${item.name}`}
                          onClick={() => {
                            setEditingId(item.id);
                            setEditQty(String(item.quantity));
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#E8E3DA] px-2.5 py-1.5 text-xs hover:border-[#D97757] dark:border-[#2C2D27]"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                          <span>{dict.fridgePage.edit}</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => removeInventoryItem(item.id)}
                      aria-label={`${dict.fridgePage.markUsed} ${item.name}`}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#E8E3DA] px-2.5 py-1.5 text-xs hover:border-[#87916C] dark:border-[#2C2D27]"
                    >
                      {dict.fridgePage.markUsed}
                    </button>

                    <button
                      type="button"
                      onClick={() => removeInventoryItem(item.id)}
                      aria-label={`${dict.fridgePage.delete} ${item.name}`}
                      className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[#E8E3DA] text-[#B54632] hover:bg-[#B54632]/10 dark:border-[#2C2D27]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
