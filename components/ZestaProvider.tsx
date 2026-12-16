'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { CURATED_RECIPES, STARTER_INVENTORY } from '@/lib/curated-recipes';
import { authFetch, getFirebaseClientAuth, logOut, signInWithGoogle } from '@/lib/firebase';
import { getDict } from '@/lib/i18n';
import {
  mergeShoppingListItems,
  selectDailyRecipe,
  syncTimersToElapsed,
} from '@/lib/recipe-engine';
import type {
  AiChefMessage,
  CookingSessionState,
  CookingTimer,
  IngredientCategory,
  InventoryItem,
  Language,
  MealPlanEntry,
  Recipe,
  RecipeFeedbackEntry,
  ShoppingListItem,
  ThemeMode,
  UserPreferences,
  UserProfile,
  ZestaWorkspaceState,
} from '@/lib/types';

const WORKSPACE_STORAGE_KEY = 'zesta_workspace_v1';
const TIMERS_STORAGE_KEY = 'zesta_timers_v1';
const THEME_STORAGE_KEY = 'zesta_theme_v1';

function getLocalCalendarDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDefaultWorkspace(): ZestaWorkspaceState {
  return {
    profile: {
      displayName: 'Home Cook',
      preferredLanguage: 'en',
      timezone:
        typeof Intl !== 'undefined'
          ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
          : 'UTC',
      measurementSystem: 'metric',
      notificationsEnabled: true,
    },
    preferences: {
      cuisines: ['Egyptian', 'Mediterranean', 'Italian'],
      favoriteIngredients: ['Tomatoes', 'Garlic'],
      dislikedIngredients: [],
      allergies: [],
      dietaryRestrictions: [],
      cookingSkill: 'intermediate',
      budgetPreference: 'moderate',
      preferredCookingTime: 45,
      defaultServings: 2,
      onboardingCompleted: false,
    },
    inventory: STARTER_INVENTORY,
    favorites: ['egyptian-koshari', 'mediterranean-shakshuka'],
    generatedRecipes: [],
    shoppingList: [],
    mealPlans: [],
    cookingSessions: {},
    feedback: [],
    dailyRecommendation: null,
    chefMessages: [],
  };
}

interface ZestaContextValue {
  workspace: ZestaWorkspaceState;
  allRecipes: Recipe[];
  dailyRecipe: Recipe;
  language: Language;
  theme: ThemeMode;
  dict: ReturnType<typeof getDict>;
  hydrated: boolean;
  firebaseUser: FirebaseUser | null;
  authAvailable: boolean;
  authLoading: boolean;
  authError: string | null;
  timers: CookingTimer[];
  signIn: () => Promise<void>;
  signOutUser: () => Promise<void>;
  setLanguage: (lang: Language) => void;
  setTheme: (mode: ThemeMode) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  resetPreferences: () => void;
  clearAllData: () => Promise<void>;
  addInventoryItem: (item: Omit<InventoryItem, 'id'>) => Promise<void>;
  addManyInventoryItems: (items: Array<Omit<InventoryItem, 'id'>>) => Promise<void>;
  updateInventoryItem: (id: string, patch: Partial<Omit<InventoryItem, 'id'>>) => Promise<void>;
  removeInventoryItem: (id: string) => Promise<void>;
  toggleFavorite: (recipeSlug: string) => Promise<void>;
  addGeneratedRecipe: (recipe: Recipe) => void;
  addMissingToShoppingList: (
    items: Array<{
      ingredientName: string;
      ingredientNameAr?: string;
      quantity: number;
      unit: string;
      category: IngredientCategory;
      sourceRecipeSlug?: string;
    }>,
  ) => void;
  toggleShoppingItem: (id: string) => void;
  removeShoppingItem: (id: string) => void;
  clearPurchasedShoppingItems: () => void;
  movePurchasedToFridge: () => Promise<number>;
  setMealPlanSlot: (entry: Omit<MealPlanEntry, 'id'>) => void;
  removeMealPlanSlot: (planDate: string, mealType: MealPlanEntry['mealType']) => void;
  generateWeeklyShoppingList: (weekDates: string[]) => number;
  saveCookingSession: (session: CookingSessionState) => void;
  recordFeedback: (entry: Omit<RecipeFeedbackEntry, 'createdAt'>) => void;
  appendChefTurn: (userMsg: string, assistantMsg: string, recipeSlug?: string) => void;
  clearChefMessages: () => void;
  addTimer: (recipeSlug: string, label: string, durationMinutes: number) => void;
  toggleTimer: (id: string) => void;
  resetTimer: (id: string) => void;
  removeTimer: (id: string) => void;
}

const ZestaContext = createContext<ZestaContextValue | null>(null);

export function ZestaProvider({ children }: { children: React.ReactNode }) {
  const [workspace, setWorkspace] = useState<ZestaWorkspaceState>(getDefaultWorkspace);
  const [theme, setThemeState] = useState<ThemeMode>('light');
  const [timers, setTimers] = useState<CookingTimer[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authAvailable, setAuthAvailable] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Hydrate workspace, timers, and theme from localStorage on client mount
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode | null;
        if (savedTheme === 'dark' || savedTheme === 'light') {
          setThemeState(savedTheme);
        }

        const rawWs = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
        if (rawWs) {
          const parsed = JSON.parse(rawWs) as Partial<ZestaWorkspaceState>;
          const defaults = getDefaultWorkspace();
          setWorkspace({
            ...defaults,
            ...parsed,
            profile: { ...defaults.profile, ...(parsed.profile ?? {}) },
            preferences: { ...defaults.preferences, ...(parsed.preferences ?? {}) },
            inventory: parsed.inventory ?? defaults.inventory,
            favorites: parsed.favorites ?? defaults.favorites,
            generatedRecipes: parsed.generatedRecipes ?? [],
            shoppingList: parsed.shoppingList ?? [],
            mealPlans: parsed.mealPlans ?? [],
            cookingSessions: parsed.cookingSessions ?? {},
            feedback: parsed.feedback ?? [],
            dailyRecommendation: parsed.dailyRecommendation ?? null,
            chefMessages: parsed.chefMessages ?? [],
          });
        }

        const rawTimers = window.localStorage.getItem(TIMERS_STORAGE_KEY);
        if (rawTimers) {
          const parsedTimers = JSON.parse(rawTimers) as CookingTimer[];
          setTimers(syncTimersToElapsed(parsedTimers, Date.now()));
        }
      } catch {
        // ignore corrupted local storage
      } finally {
        setHydrated(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Firebase Auth listener + Cloud SQL workspace bootstrap when signed in
  useEffect(() => {
    let unsub: (() => void) | undefined;
    let active = true;
    getFirebaseClientAuth().then((auth) => {
      if (!active || !auth) return;
      setAuthAvailable(true);
      unsub = onAuthStateChanged(auth, async (user) => {
        setFirebaseUser(user);
        if (user) {
          try {
            const res = await authFetch('/api/user/bootstrap');
            if (res.ok) {
              const data = (await res.json()) as { workspace?: ZestaWorkspaceState };
              if (data.workspace) {
                setWorkspace((prev) => ({
                  ...prev,
                  ...data.workspace,
                  inventory:
                    data.workspace!.inventory.length > 0
                      ? data.workspace!.inventory
                      : prev.inventory,
                }));
              }
            }
          } catch {
            // Keep local workspace intact if backend sync is temporarily unavailable
          }
        }
      });
    });
    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, []);

  // Persist workspace locally
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // ignore quota errors
    }
  }, [workspace, hydrated]);

  // Persist timers locally & tick every second while any timer runs
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(TIMERS_STORAGE_KEY, JSON.stringify(timers));
    } catch {
      // ignore
    }
  }, [timers, hydrated]);

  const hasRunningTimer = timers.some((t) => t.running);
  useEffect(() => {
    if (!hasRunningTimer) return;
    const interval = window.setInterval(() => {
      setTimers((prev) => syncTimersToElapsed(prev, Date.now()));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [hasRunningTimer]);

  // Apply dir, lang, and theme classes to <html>
  const language = workspace.profile.preferredLanguage;
  useEffect(() => {
    const html = document.documentElement;
    html.lang = language;
    html.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language]);

  useEffect(() => {
    const html = document.documentElement;
    if (theme === 'dark') {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const allRecipes = useMemo(
    () => [...workspace.generatedRecipes, ...CURATED_RECIPES],
    [workspace.generatedRecipes],
  );

  // Daily Recipe per local calendar day (persisted, does not change on reload)
  const localToday = getLocalCalendarDate();
  const dailyRecipe = useMemo(() => {
    const stored = workspace.dailyRecommendation;
    if (stored && stored.date === localToday) {
      const found = allRecipes.find((r) => r.slug === stored.recipeSlug);
      if (found) return found;
    }
    return selectDailyRecipe(allRecipes, workspace.inventory, workspace.preferences, localToday);
  }, [allRecipes, workspace.dailyRecommendation, workspace.inventory, workspace.preferences, localToday]);

  useEffect(() => {
    if (!hydrated) return;
    if (workspace.dailyRecommendation?.date === localToday) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setWorkspace((prev) => ({
        ...prev,
        dailyRecommendation: { date: localToday, recipeSlug: dailyRecipe.slug },
      }));
    });
    if (firebaseUser) {
      authFetch('/api/daily-recipe', {
        method: 'POST',
        body: JSON.stringify({
          recipeSlug: dailyRecipe.slug,
          date: localToday,
          timezone: workspace.profile.timezone,
        }),
      }).catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [
    hydrated,
    workspace.dailyRecommendation?.date,
    localToday,
    dailyRecipe.slug,
    firebaseUser,
    workspace.profile.timezone,
  ]);

  const dict = useMemo(() => getDict(language), [language]);

  const signIn = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in could not complete.');
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await logOut();
    setFirebaseUser(null);
  }, []);

  const setLanguage = useCallback(
    (lang: Language) => {
      setWorkspace((prev) => ({
        ...prev,
        profile: { ...prev.profile, preferredLanguage: lang },
      }));
      if (firebaseUser) {
        authFetch('/api/user/bootstrap', {
          method: 'PUT',
          body: JSON.stringify({ profile: { preferredLanguage: lang } }),
        }).catch(() => {});
      }
    },
    [firebaseUser],
  );

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
  }, []);

  const updateProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      setWorkspace((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...patch },
      }));
      if (firebaseUser) {
        authFetch('/api/user/bootstrap', {
          method: 'PUT',
          body: JSON.stringify({ profile: patch }),
        }).catch(() => {});
      }
    },
    [firebaseUser],
  );

  const updatePreferences = useCallback(
    (patch: Partial<UserPreferences>) => {
      setWorkspace((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, ...patch },
      }));
      if (firebaseUser) {
        authFetch('/api/user/bootstrap', {
          method: 'PUT',
          body: JSON.stringify({ preferences: patch }),
        }).catch(() => {});
      }
    },
    [firebaseUser],
  );

  const resetPreferences = useCallback(() => {
    const defaults = getDefaultWorkspace().preferences;
    updatePreferences({ ...defaults, onboardingCompleted: true });
  }, [updatePreferences]);

  const clearAllData = useCallback(async () => {
    if (firebaseUser) {
      await authFetch('/api/user/bootstrap', { method: 'DELETE' }).catch(() => {});
    }
    const fresh = getDefaultWorkspace();
    setWorkspace(fresh);
    setTimers([]);
    window.localStorage.removeItem(WORKSPACE_STORAGE_KEY);
    window.localStorage.removeItem(TIMERS_STORAGE_KEY);
  }, [firebaseUser]);

  const addInventoryItem = useCallback(
    async (item: Omit<InventoryItem, 'id'>) => {
      let id = `inv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      if (firebaseUser) {
        try {
          const res = await authFetch('/api/inventory', {
            method: 'POST',
            body: JSON.stringify(item),
          });
          if (res.ok) {
            const data = (await res.json()) as { item?: InventoryItem };
            if (data.item) id = data.item.id;
          }
        } catch {
          // keep local id
        }
      }
      setWorkspace((prev) => ({
        ...prev,
        inventory: [{ ...item, id, updatedAt: new Date().toISOString() }, ...prev.inventory],
      }));
    },
    [firebaseUser],
  );

  const addManyInventoryItems = useCallback(
    async (items: Array<Omit<InventoryItem, 'id'>>) => {
      for (const item of items) {
        await addInventoryItem(item);
      }
    },
    [addInventoryItem],
  );

  const updateInventoryItem = useCallback(
    async (id: string, patch: Partial<Omit<InventoryItem, 'id'>>) => {
      setWorkspace((prev) => ({
        ...prev,
        inventory: prev.inventory.map((it) =>
          it.id === id ? { ...it, ...patch, updatedAt: new Date().toISOString() } : it,
        ),
      }));
      if (firebaseUser && /^\d+$/.test(id)) {
        authFetch('/api/inventory', {
          method: 'PATCH',
          body: JSON.stringify({ id, patch }),
        }).catch(() => {});
      }
    },
    [firebaseUser],
  );

  const removeInventoryItem = useCallback(
    async (id: string) => {
      setWorkspace((prev) => ({
        ...prev,
        inventory: prev.inventory.filter((it) => it.id !== id),
      }));
      if (firebaseUser && /^\d+$/.test(id)) {
        authFetch(`/api/inventory?id=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
      }
    },
    [firebaseUser],
  );

  const toggleFavorite = useCallback(
    async (recipeSlug: string) => {
      setWorkspace((prev) => {
        const exists = prev.favorites.includes(recipeSlug);
        return {
          ...prev,
          favorites: exists
            ? prev.favorites.filter((s) => s !== recipeSlug)
            : [recipeSlug, ...prev.favorites],
        };
      });
      if (firebaseUser) {
        authFetch('/api/favorites', {
          method: 'POST',
          body: JSON.stringify({ recipeSlug }),
        }).catch(() => {});
      }
    },
    [firebaseUser],
  );

  const addGeneratedRecipe = useCallback((recipe: Recipe) => {
    setWorkspace((prev) => ({
      ...prev,
      generatedRecipes: [
        recipe,
        ...prev.generatedRecipes.filter((r) => r.slug !== recipe.slug),
      ],
    }));
  }, []);

  const syncShoppingListToCloud = useCallback(
    (items: ShoppingListItem[]) => {
      if (firebaseUser) {
        authFetch('/api/shopping-list', {
          method: 'PUT',
          body: JSON.stringify({ items }),
        }).catch(() => {});
      }
    },
    [firebaseUser],
  );

  const addMissingToShoppingList = useCallback(
    (
      items: Array<{
        ingredientName: string;
        ingredientNameAr?: string;
        quantity: number;
        unit: string;
        category: IngredientCategory;
        sourceRecipeSlug?: string;
      }>,
    ) => {
      setWorkspace((prev) => {
        const nextList = mergeShoppingListItems(prev.shoppingList, items);
        syncShoppingListToCloud(nextList);
        return { ...prev, shoppingList: nextList };
      });
    },
    [syncShoppingListToCloud],
  );

  const toggleShoppingItem = useCallback(
    (id: string) => {
      setWorkspace((prev) => {
        const nextList = prev.shoppingList.map((item) =>
          item.id === id ? { ...item, purchased: !item.purchased } : item,
        );
        syncShoppingListToCloud(nextList);
        return { ...prev, shoppingList: nextList };
      });
    },
    [syncShoppingListToCloud],
  );

  const removeShoppingItem = useCallback(
    (id: string) => {
      setWorkspace((prev) => {
        const nextList = prev.shoppingList.filter((item) => item.id !== id);
        syncShoppingListToCloud(nextList);
        return { ...prev, shoppingList: nextList };
      });
    },
    [syncShoppingListToCloud],
  );

  const clearPurchasedShoppingItems = useCallback(() => {
    setWorkspace((prev) => {
      const nextList = prev.shoppingList.filter((item) => !item.purchased);
      syncShoppingListToCloud(nextList);
      return { ...prev, shoppingList: nextList };
    });
  }, [syncShoppingListToCloud]);

  const movePurchasedToFridge = useCallback(async (): Promise<number> => {
    const purchased = workspace.shoppingList.filter((i) => i.purchased);
    if (!purchased.length) return 0;

    for (const item of purchased) {
      await addInventoryItem({
        name: item.ingredientName,
        nameAr: item.ingredientNameAr,
        category: item.category,
        quantity: item.quantity,
        unit: item.unit,
        storageLocation: 'refrigerator',
        purchaseDate: getLocalCalendarDate(),
      });
    }

    setWorkspace((prev) => {
      const nextList = prev.shoppingList.filter((item) => !item.purchased);
      syncShoppingListToCloud(nextList);
      return { ...prev, shoppingList: nextList };
    });
    return purchased.length;
  }, [workspace.shoppingList, addInventoryItem, syncShoppingListToCloud]);

  const setMealPlanSlot = useCallback(
    (entry: Omit<MealPlanEntry, 'id'>) => {
      setWorkspace((prev) => {
        const filtered = prev.mealPlans.filter(
          (m) => !(m.planDate === entry.planDate && m.mealType === entry.mealType),
        );
        const nextPlans = [
          ...filtered,
          { ...entry, id: `plan-${entry.planDate}-${entry.mealType}` },
        ];
        if (firebaseUser) {
          authFetch('/api/meal-planner', {
            method: 'PUT',
            body: JSON.stringify({ entries: nextPlans }),
          }).catch(() => {});
        }
        return { ...prev, mealPlans: nextPlans };
      });
    },
    [firebaseUser],
  );

  const removeMealPlanSlot = useCallback(
    (planDate: string, mealType: MealPlanEntry['mealType']) => {
      setWorkspace((prev) => {
        const nextPlans = prev.mealPlans.filter(
          (m) => !(m.planDate === planDate && m.mealType === mealType),
        );
        if (firebaseUser) {
          authFetch('/api/meal-planner', {
            method: 'PUT',
            body: JSON.stringify({ entries: nextPlans }),
          }).catch(() => {});
        }
        return { ...prev, mealPlans: nextPlans };
      });
    },
    [firebaseUser],
  );

  const generateWeeklyShoppingList = useCallback(
    (weekDates: string[]): number => {
      const weekSet = new Set(weekDates);
      const entries = workspace.mealPlans.filter((p) => weekSet.has(p.planDate));
      const inventoryNames = new Set(
        workspace.inventory.map((i) => i.name.trim().toLowerCase()),
      );

      const toAdd: Array<{
        ingredientName: string;
        ingredientNameAr?: string;
        quantity: number;
        unit: string;
        category: IngredientCategory;
        sourceRecipeSlug?: string;
      }> = [];

      for (const entry of entries) {
        const recipe = allRecipes.find((r) => r.slug === entry.recipeSlug);
        if (!recipe) continue;
        const factor = entry.servings / recipe.servings;
        for (const ing of recipe.ingredients) {
          const lower = ing.name.toLowerCase();
          const alreadyHave = Array.from(inventoryNames).some(
            (n) => n.includes(lower) || lower.includes(n),
          );
          if (!alreadyHave) {
            toAdd.push({
              ingredientName: ing.name,
              ingredientNameAr: ing.nameAr,
              quantity: Math.round(ing.quantity * factor * 100) / 100,
              unit: ing.unit,
              category: ing.category,
              sourceRecipeSlug: recipe.slug,
            });
          }
        }
      }

      if (toAdd.length > 0) {
        addMissingToShoppingList(toAdd);
      }
      return toAdd.length;
    },
    [workspace.mealPlans, workspace.inventory, allRecipes, addMissingToShoppingList],
  );

  const saveCookingSession = useCallback(
    (session: CookingSessionState) => {
      setWorkspace((prev) => ({
        ...prev,
        cookingSessions: {
          ...prev.cookingSessions,
          [session.recipeSlug]: session,
        },
      }));
      if (firebaseUser) {
        authFetch('/api/cooking-session', {
          method: 'POST',
          body: JSON.stringify(session),
        }).catch(() => {});
      }
    },
    [firebaseUser],
  );

  const recordFeedback = useCallback(
    (entry: Omit<RecipeFeedbackEntry, 'createdAt'>) => {
      const full: RecipeFeedbackEntry = {
        ...entry,
        createdAt: new Date().toISOString(),
      };
      setWorkspace((prev) => ({
        ...prev,
        feedback: [full, ...prev.feedback.slice(0, 49)],
      }));
      if (firebaseUser) {
        authFetch('/api/feedback', {
          method: 'POST',
          body: JSON.stringify(entry),
        }).catch(() => {});
      }
    },
    [firebaseUser],
  );

  const appendChefTurn = useCallback(
    (userMsg: string, assistantMsg: string, recipeSlug?: string) => {
      const now = new Date().toISOString();
      const userTurn: AiChefMessage = {
        id: `msg-u-${Date.now()}`,
        role: 'user',
        content: userMsg,
        recipeSlug,
        createdAt: now,
      };
      const aiTurn: AiChefMessage = {
        id: `msg-a-${Date.now() + 1}`,
        role: 'assistant',
        content: assistantMsg,
        recipeSlug,
        createdAt: now,
      };
      setWorkspace((prev) => ({
        ...prev,
        chefMessages: [...prev.chefMessages, userTurn, aiTurn],
      }));
    },
    [],
  );

  const clearChefMessages = useCallback(() => {
    setWorkspace((prev) => ({ ...prev, chefMessages: [] }));
  }, []);

  const addTimer = useCallback((recipeSlug: string, label: string, durationMinutes: number) => {
    const secs = Math.max(10, Math.round(durationMinutes * 60));
    const timer: CookingTimer = {
      id: `timer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      recipeSlug,
      label,
      durationSeconds: secs,
      remainingSeconds: secs,
      running: true,
      lastTickAt: Date.now(),
    };
    setTimers((prev) => [...prev, timer]);
  }, []);

  const toggleTimer = useCallback((id: string) => {
    const now = Date.now();
    setTimers((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              running: t.remainingSeconds > 0 ? !t.running : false,
              lastTickAt: now,
            }
          : t,
      ),
    );
  }, []);

  const resetTimer = useCallback((id: string) => {
    setTimers((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              remainingSeconds: t.durationSeconds,
              running: false,
              lastTickAt: Date.now(),
            }
          : t,
      ),
    );
  }, []);

  const removeTimer = useCallback((id: string) => {
    setTimers((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ZestaContext.Provider
      value={{
        workspace,
        allRecipes,
        dailyRecipe,
        language,
        theme,
        dict,
        hydrated,
        firebaseUser,
        authAvailable,
        authLoading,
        authError,
        timers,
        signIn,
        signOutUser,
        setLanguage,
        setTheme,
        updateProfile,
        updatePreferences,
        resetPreferences,
        clearAllData,
        addInventoryItem,
        addManyInventoryItems,
        updateInventoryItem,
        removeInventoryItem,
        toggleFavorite,
        addGeneratedRecipe,
        addMissingToShoppingList,
        toggleShoppingItem,
        removeShoppingItem,
        clearPurchasedShoppingItems,
        movePurchasedToFridge,
        setMealPlanSlot,
        removeMealPlanSlot,
        generateWeeklyShoppingList,
        saveCookingSession,
        recordFeedback,
        appendChefTurn,
        clearChefMessages,
        addTimer,
        toggleTimer,
        resetTimer,
        removeTimer,
      }}
    >
      {children}
    </ZestaContext.Provider>
  );
}

export function useZesta() {
  const ctx = useContext(ZestaContext);
  if (!ctx) throw new Error('useZesta must be used inside ZestaProvider');
  return ctx;
}
