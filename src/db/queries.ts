import 'server-only';
import { and, desc, eq } from 'drizzle-orm';
import { db, isDatabaseConfigured } from './index.ts';
import {
  aiChefMessages,
  cookingSessions,
  dailyRecommendations,
  favorites,
  mealPlans,
  recipes,
  shoppingListItems,
  userInventory,
  userPreferences,
  userRecipeFeedback,
  users,
} from './schema.ts';
import type {
  AiChefMessage,
  CookingSessionState,
  IngredientCategory,
  InventoryItem,
  Language,
  MealPlanEntry,
  MealType,
  MeasurementSystem,
  Recipe,
  ShoppingListItem,
  StorageLocation,
  UserPreferences,
  UserProfile,
  ZestaWorkspaceState,
} from '@/lib/types';

export function ensureDatabaseReady(): boolean {
  return isDatabaseConfigured();
}

export async function upsertUserRecord(params: {
  uid: string;
  email: string;
  displayName?: string | null;
  avatarUrl?: string | null;
}) {
  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, params.uid))
      .limit(1);

    if (existing.length > 0) {
      const [updated] = await db
        .update(users)
        .set({
          email: params.email,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existing[0].id))
        .returning();
      return updated;
    }

    const [created] = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: params.email,
        displayName: params.displayName ?? params.email.split('@')[0] ?? 'Chef',
        avatarUrl: params.avatarUrl ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email: params.email, updatedAt: new Date() },
      })
      .returning();

    await db
      .insert(userPreferences)
      .values({ userId: created.id })
      .onConflictDoNothing({ target: userPreferences.userId });

    return created;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database user sync failed.', { cause: error });
  }
}

export async function fetchUserWorkspace(uid: string, email: string): Promise<ZestaWorkspaceState> {
  try {
    const user = await upsertUserRecord({ uid, email });
    const [prefsRows, invRows, favRows, genRecipeRows, shopRows, planRows, sessionRows, feedbackRows, dailyRows, chefRows] =
      await Promise.all([
        db.select().from(userPreferences).where(eq(userPreferences.userId, user.id)).limit(1),
        db.select().from(userInventory).where(eq(userInventory.userId, user.id)).orderBy(desc(userInventory.updatedAt)),
        db.select().from(favorites).where(eq(favorites.userId, user.id)).orderBy(desc(favorites.createdAt)),
        db.select().from(recipes).where(eq(recipes.ownerUserId, user.id)).orderBy(desc(recipes.createdAt)),
        db.select().from(shoppingListItems).where(eq(shoppingListItems.userId, user.id)).orderBy(desc(shoppingListItems.createdAt)),
        db.select().from(mealPlans).where(eq(mealPlans.userId, user.id)).orderBy(mealPlans.planDate),
        db.select().from(cookingSessions).where(eq(cookingSessions.userId, user.id)),
        db.select().from(userRecipeFeedback).where(eq(userRecipeFeedback.userId, user.id)).orderBy(desc(userRecipeFeedback.createdAt)),
        db.select().from(dailyRecommendations).where(eq(dailyRecommendations.userId, user.id)).orderBy(desc(dailyRecommendations.createdAt)).limit(1),
        db.select().from(aiChefMessages).where(eq(aiChefMessages.userId, user.id)).orderBy(aiChefMessages.createdAt).limit(40),
      ]);

    const pref = prefsRows[0];
    const profile: UserProfile = {
      displayName: user.displayName ?? email.split('@')[0] ?? 'Chef',
      email: user.email,
      avatarUrl: user.avatarUrl ?? undefined,
      preferredLanguage: (user.preferredLanguage as Language) || 'en',
      timezone: user.timezone || 'UTC',
      measurementSystem: (user.measurementSystem as MeasurementSystem) || 'metric',
      notificationsEnabled: user.notificationsEnabled,
    };

    const preferences: UserPreferences = pref
      ? {
          cuisines: pref.cuisines ?? [],
          favoriteIngredients: pref.favoriteIngredients ?? [],
          dislikedIngredients: pref.dislikedIngredients ?? [],
          allergies: pref.allergies ?? [],
          dietaryRestrictions: pref.dietaryRestrictions ?? [],
          cookingSkill: (pref.cookingSkill as UserPreferences['cookingSkill']) || 'intermediate',
          budgetPreference: (pref.budgetPreference as UserPreferences['budgetPreference']) || 'moderate',
          preferredCookingTime: pref.preferredCookingTime ?? 45,
          defaultServings: pref.defaultServings ?? 2,
          onboardingCompleted: pref.onboardingCompleted ?? false,
        }
      : {
          cuisines: [],
          favoriteIngredients: [],
          dislikedIngredients: [],
          allergies: [],
          dietaryRestrictions: [],
          cookingSkill: 'intermediate',
          budgetPreference: 'moderate',
          preferredCookingTime: 45,
          defaultServings: 2,
          onboardingCompleted: false,
        };

    const inventory: InventoryItem[] = invRows.map((row) => ({
      id: String(row.id),
      name: row.name,
      nameAr: row.nameAr ?? undefined,
      category: (row.category as IngredientCategory) || 'Other',
      quantity: row.quantity,
      unit: row.unit,
      storageLocation: (row.storageLocation as StorageLocation) || 'refrigerator',
      purchaseDate: row.purchaseDate ?? undefined,
      expirationDate: row.expirationDate ?? undefined,
      notes: row.notes ?? undefined,
      updatedAt: row.updatedAt.toISOString(),
    }));

    const generatedRecipes: Recipe[] = genRecipeRows.map((row) => ({
      slug: row.slug,
      title: row.title,
      titleAr: row.titleAr,
      description: row.description,
      descriptionAr: row.descriptionAr,
      cuisine: row.cuisine,
      cuisineAr: row.cuisineAr,
      mealType: row.mealType as MealType,
      difficulty: row.difficulty as Recipe['difficulty'],
      prepTime: row.prepTime,
      cookTime: row.cookTime,
      servings: row.servings,
      imageUrl: row.imageUrl,
      ingredients: row.ingredients as Recipe['ingredients'],
      instructions: row.instructions as Recipe['instructions'],
      nutrition: row.nutrition as Recipe['nutrition'],
      dietaryTags: row.dietaryTags ?? [],
      allergens: row.allergens ?? [],
      equipment: row.equipment ?? [],
      estimatedCostUsd: row.estimatedCostUsd ?? 0,
      foodSafetyNotes: row.foodSafetyNotes ?? undefined,
      foodSafetyNotesAr: row.foodSafetyNotesAr ?? undefined,
      sourceType: (row.sourceType as Recipe['sourceType']) || 'ai_generated',
    }));

    const shoppingList: ShoppingListItem[] = shopRows.map((row) => ({
      id: String(row.id),
      ingredientName: row.ingredientName,
      ingredientNameAr: row.ingredientNameAr ?? undefined,
      quantity: row.quantity,
      unit: row.unit,
      category: (row.category as IngredientCategory) || 'Other',
      purchased: row.purchased,
      sourceRecipeSlug: row.sourceRecipeSlug ?? undefined,
    }));

    const plans: MealPlanEntry[] = planRows.map((row) => ({
      id: String(row.id),
      planDate: row.planDate,
      mealType: row.mealType as MealType,
      recipeSlug: row.recipeSlug,
      recipeTitle: row.recipeTitle,
      recipeTitleAr: row.recipeTitleAr ?? undefined,
      servings: row.servings,
    }));

    const sessionsMap: Record<string, CookingSessionState> = {};
    for (const s of sessionRows) {
      sessionsMap[s.recipeSlug] = {
        recipeSlug: s.recipeSlug,
        currentStep: s.currentStep,
        completedSteps: s.completedSteps ?? [],
        startedAt: s.startedAt.toISOString(),
        completedAt: s.completedAt?.toISOString(),
      };
    }

    const chefMsgs: AiChefMessage[] = chefRows.map((c) => ({
      id: String(c.id),
      role: (c.role as 'user' | 'assistant') || 'assistant',
      content: c.content,
      recipeSlug: c.recipeSlug ?? undefined,
      createdAt: c.createdAt.toISOString(),
    }));

    const latestDaily = dailyRows[0];

    return {
      profile,
      preferences,
      inventory,
      favorites: favRows.map((f) => f.recipeSlug),
      generatedRecipes,
      shoppingList,
      mealPlans: plans,
      cookingSessions: sessionsMap,
      feedback: feedbackRows.map((fb) => ({
        recipeSlug: fb.recipeSlug,
        rating: fb.rating ?? undefined,
        feedbackType: fb.feedbackType as ZestaWorkspaceState['feedback'][number]['feedbackType'],
        notes: fb.notes ?? undefined,
        createdAt: fb.createdAt.toISOString(),
      })),
      dailyRecommendation: latestDaily
        ? {
            date: latestDaily.recommendationDate,
            recipeSlug: latestDaily.recipeSlug,
            reason: latestDaily.reason ?? undefined,
          }
        : null,
      chefMessages: chefMsgs,
    };
  } catch (error) {
    console.error('Failed to fetch user workspace:', error);
    throw new Error('Failed to load kitchen workspace.', { cause: error });
  }
}

export async function updateUserProfileAndPreferences(
  uid: string,
  email: string,
  payload: { profile?: Partial<UserProfile>; preferences?: Partial<UserPreferences> },
) {
  try {
    const user = await upsertUserRecord({ uid, email });
    if (payload.profile) {
      await db
        .update(users)
        .set({
          displayName: payload.profile.displayName ?? user.displayName,
          preferredLanguage: payload.profile.preferredLanguage ?? user.preferredLanguage,
          timezone: payload.profile.timezone ?? user.timezone,
          measurementSystem: payload.profile.measurementSystem ?? user.measurementSystem,
          notificationsEnabled:
            typeof payload.profile.notificationsEnabled === 'boolean'
              ? payload.profile.notificationsEnabled
              : user.notificationsEnabled,
          updatedAt: new Date(),
        })
        .where(eq(users.id, user.id));
    }

    if (payload.preferences) {
      await db
        .insert(userPreferences)
        .values({
          userId: user.id,
          cuisines: payload.preferences.cuisines ?? [],
          favoriteIngredients: payload.preferences.favoriteIngredients ?? [],
          dislikedIngredients: payload.preferences.dislikedIngredients ?? [],
          allergies: payload.preferences.allergies ?? [],
          dietaryRestrictions: payload.preferences.dietaryRestrictions ?? [],
          cookingSkill: payload.preferences.cookingSkill ?? 'intermediate',
          budgetPreference: payload.preferences.budgetPreference ?? 'moderate',
          preferredCookingTime: payload.preferences.preferredCookingTime ?? 45,
          defaultServings: payload.preferences.defaultServings ?? 2,
          onboardingCompleted: payload.preferences.onboardingCompleted ?? true,
        })
        .onConflictDoUpdate({
          target: userPreferences.userId,
          set: {
            ...(payload.preferences.cuisines !== undefined ? { cuisines: payload.preferences.cuisines } : {}),
            ...(payload.preferences.favoriteIngredients !== undefined
              ? { favoriteIngredients: payload.preferences.favoriteIngredients }
              : {}),
            ...(payload.preferences.dislikedIngredients !== undefined
              ? { dislikedIngredients: payload.preferences.dislikedIngredients }
              : {}),
            ...(payload.preferences.allergies !== undefined ? { allergies: payload.preferences.allergies } : {}),
            ...(payload.preferences.dietaryRestrictions !== undefined
              ? { dietaryRestrictions: payload.preferences.dietaryRestrictions }
              : {}),
            ...(payload.preferences.cookingSkill !== undefined
              ? { cookingSkill: payload.preferences.cookingSkill }
              : {}),
            ...(payload.preferences.budgetPreference !== undefined
              ? { budgetPreference: payload.preferences.budgetPreference }
              : {}),
            ...(payload.preferences.preferredCookingTime !== undefined
              ? { preferredCookingTime: payload.preferences.preferredCookingTime }
              : {}),
            ...(payload.preferences.defaultServings !== undefined
              ? { defaultServings: payload.preferences.defaultServings }
              : {}),
            ...(payload.preferences.onboardingCompleted !== undefined
              ? { onboardingCompleted: payload.preferences.onboardingCompleted }
              : {}),
            updatedAt: new Date(),
          },
        });
    }
  } catch (error) {
    console.error('Failed updating profile/preferences:', error);
    throw new Error('Failed to save settings.', { cause: error });
  }
}

export async function deleteUserAccountData(uid: string) {
  try {
    await db.delete(users).where(eq(users.uid, uid));
  } catch (error) {
    console.error('Failed deleting user data:', error);
    throw new Error('Failed to delete account data.', { cause: error });
  }
}

export async function addInventoryRow(uid: string, email: string, item: Omit<InventoryItem, 'id'>) {
  try {
    const user = await upsertUserRecord({ uid, email });
    const [inserted] = await db
      .insert(userInventory)
      .values({
        userId: user.id,
        name: item.name,
        nameAr: item.nameAr ?? null,
        category: item.category,
        quantity: item.quantity,
        unit: item.unit,
        storageLocation: item.storageLocation,
        purchaseDate: item.purchaseDate ?? null,
        expirationDate: item.expirationDate ?? null,
        notes: item.notes ?? null,
      })
      .returning();
    return {
      ...item,
      id: String(inserted.id),
      updatedAt: inserted.updatedAt.toISOString(),
    };
  } catch (error) {
    console.error('Failed inserting inventory row:', error);
    throw new Error('Failed to add ingredient.', { cause: error });
  }
}

export async function updateInventoryRow(
  uid: string,
  itemId: number,
  patch: Partial<Omit<InventoryItem, 'id'>>,
) {
  try {
    const [user] = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (!user) return null;
    const [updated] = await db
      .update(userInventory)
      .set({
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.nameAr !== undefined ? { nameAr: patch.nameAr } : {}),
        ...(patch.category !== undefined ? { category: patch.category } : {}),
        ...(patch.quantity !== undefined ? { quantity: patch.quantity } : {}),
        ...(patch.unit !== undefined ? { unit: patch.unit } : {}),
        ...(patch.storageLocation !== undefined ? { storageLocation: patch.storageLocation } : {}),
        ...(patch.purchaseDate !== undefined ? { purchaseDate: patch.purchaseDate || null } : {}),
        ...(patch.expirationDate !== undefined ? { expirationDate: patch.expirationDate || null } : {}),
        ...(patch.notes !== undefined ? { notes: patch.notes || null } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(userInventory.id, itemId), eq(userInventory.userId, user.id)))
      .returning();
    return updated ?? null;
  } catch (error) {
    console.error('Failed updating inventory row:', error);
    throw new Error('Failed to update ingredient.', { cause: error });
  }
}

export async function deleteInventoryRow(uid: string, itemId: number) {
  try {
    const [user] = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (!user) return;
    await db
      .delete(userInventory)
      .where(and(eq(userInventory.id, itemId), eq(userInventory.userId, user.id)));
  } catch (error) {
    console.error('Failed deleting inventory row:', error);
    throw new Error('Failed to remove ingredient.', { cause: error });
  }
}

export async function toggleFavoriteRow(uid: string, email: string, recipeSlug: string) {
  try {
    const user = await upsertUserRecord({ uid, email });
    const existing = await db
      .select()
      .from(favorites)
      .where(and(eq(favorites.userId, user.id), eq(favorites.recipeSlug, recipeSlug)))
      .limit(1);

    if (existing.length > 0) {
      await db.delete(favorites).where(eq(favorites.id, existing[0].id));
      return { favorited: false };
    }
    await db.insert(favorites).values({ userId: user.id, recipeSlug });
    return { favorited: true };
  } catch (error) {
    console.error('Failed toggling favorite:', error);
    throw new Error('Failed to update favorite.', { cause: error });
  }
}

export async function saveGeneratedRecipeRow(uid: string, email: string, recipe: Recipe) {
  try {
    const user = await upsertUserRecord({ uid, email });
    await db
      .insert(recipes)
      .values({
        slug: recipe.slug,
        ownerUserId: user.id,
        title: recipe.title,
        titleAr: recipe.titleAr,
        description: recipe.description,
        descriptionAr: recipe.descriptionAr,
        cuisine: recipe.cuisine,
        cuisineAr: recipe.cuisineAr,
        mealType: recipe.mealType,
        difficulty: recipe.difficulty,
        prepTime: recipe.prepTime,
        cookTime: recipe.cookTime,
        servings: recipe.servings,
        imageUrl: recipe.imageUrl,
        ingredients: recipe.ingredients,
        instructions: recipe.instructions,
        nutrition: recipe.nutrition,
        dietaryTags: recipe.dietaryTags,
        allergens: recipe.allergens,
        equipment: recipe.equipment,
        estimatedCostUsd: recipe.estimatedCostUsd,
        foodSafetyNotes: recipe.foodSafetyNotes ?? null,
        foodSafetyNotesAr: recipe.foodSafetyNotesAr ?? null,
        sourceType: recipe.sourceType,
      })
      .onConflictDoNothing({ target: recipes.slug });
  } catch (error) {
    console.error('Failed saving generated recipe:', error);
    throw new Error('Failed to save recipe.', { cause: error });
  }
}

export async function saveDailyRecommendationRow(
  uid: string,
  email: string,
  recipeSlug: string,
  recommendationDate: string,
  timezone: string,
) {
  try {
    const user = await upsertUserRecord({ uid, email });
    const existing = await db
      .select()
      .from(dailyRecommendations)
      .where(
        and(
          eq(dailyRecommendations.userId, user.id),
          eq(dailyRecommendations.recommendationDate, recommendationDate),
        ),
      )
      .limit(1);

    if (existing.length > 0) {
      return existing[0];
    }

    const [created] = await db
      .insert(dailyRecommendations)
      .values({
        userId: user.id,
        recipeSlug,
        recommendationDate,
        timezone,
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Failed saving daily recommendation:', error);
    throw new Error('Failed to save daily recommendation.', { cause: error });
  }
}

export async function upsertCookingSessionRow(
  uid: string,
  email: string,
  session: CookingSessionState,
) {
  try {
    const user = await upsertUserRecord({ uid, email });
    const existing = await db
      .select()
      .from(cookingSessions)
      .where(and(eq(cookingSessions.userId, user.id), eq(cookingSessions.recipeSlug, session.recipeSlug)))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(cookingSessions)
        .set({
          currentStep: session.currentStep,
          completedSteps: session.completedSteps,
          completedAt: session.completedAt ? new Date(session.completedAt) : null,
        })
        .where(eq(cookingSessions.id, existing[0].id));
      return;
    }

    await db.insert(cookingSessions).values({
      userId: user.id,
      recipeSlug: session.recipeSlug,
      currentStep: session.currentStep,
      completedSteps: session.completedSteps,
      completedAt: session.completedAt ? new Date(session.completedAt) : null,
    });
  } catch (error) {
    console.error('Failed saving cooking session:', error);
    throw new Error('Failed to save cooking progress.', { cause: error });
  }
}

export async function replaceShoppingListRows(uid: string, email: string, items: ShoppingListItem[]) {
  try {
    const user = await upsertUserRecord({ uid, email });
    await db.delete(shoppingListItems).where(eq(shoppingListItems.userId, user.id));
    if (items.length > 0) {
      await db.insert(shoppingListItems).values(
        items.map((item) => ({
          userId: user.id,
          ingredientName: item.ingredientName,
          ingredientNameAr: item.ingredientNameAr ?? null,
          quantity: item.quantity,
          unit: item.unit,
          category: item.category,
          purchased: item.purchased,
          sourceRecipeSlug: item.sourceRecipeSlug ?? null,
        })),
      );
    }
  } catch (error) {
    console.error('Failed replacing shopping list:', error);
    throw new Error('Failed to save shopping list.', { cause: error });
  }
}

export async function replaceMealPlansRows(uid: string, email: string, entries: MealPlanEntry[]) {
  try {
    const user = await upsertUserRecord({ uid, email });
    await db.delete(mealPlans).where(eq(mealPlans.userId, user.id));
    if (entries.length > 0) {
      await db.insert(mealPlans).values(
        entries.map((entry) => ({
          userId: user.id,
          planDate: entry.planDate,
          mealType: entry.mealType,
          recipeSlug: entry.recipeSlug,
          recipeTitle: entry.recipeTitle,
          recipeTitleAr: entry.recipeTitleAr ?? null,
          servings: entry.servings,
        })),
      );
    }
  } catch (error) {
    console.error('Failed saving meal plans:', error);
    throw new Error('Failed to save meal plan.', { cause: error });
  }
}

export async function addFeedbackRow(
  uid: string,
  email: string,
  feedback: { recipeSlug: string; rating?: number; feedbackType: string; notes?: string },
) {
  try {
    const user = await upsertUserRecord({ uid, email });
    await db.insert(userRecipeFeedback).values({
      userId: user.id,
      recipeSlug: feedback.recipeSlug,
      rating: feedback.rating ?? null,
      feedbackType: feedback.feedbackType,
      notes: feedback.notes ?? null,
    });
  } catch (error) {
    console.error('Failed saving recipe feedback:', error);
    throw new Error('Failed to save feedback.', { cause: error });
  }
}

export async function appendChefMessages(
  uid: string,
  email: string,
  messages: Array<{ role: 'user' | 'assistant'; content: string; recipeSlug?: string }>,
) {
  try {
    const user = await upsertUserRecord({ uid, email });
    await db.insert(aiChefMessages).values(
      messages.map((m) => ({
        userId: user.id,
        role: m.role,
        content: m.content,
        recipeSlug: m.recipeSlug ?? null,
      })),
    );
  } catch (error) {
    console.error('Failed saving AI chef history:', error);
  }
}
