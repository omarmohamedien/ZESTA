import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  avatarUrl: text('avatar_url'),
  preferredLanguage: text('preferred_language').notNull().default('en'),
  timezone: text('timezone').notNull().default('UTC'),
  measurementSystem: text('measurement_system').notNull().default('metric'),
  notificationsEnabled: boolean('notifications_enabled').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const userPreferences = pgTable('user_preferences', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  cuisines: jsonb('cuisines').$type<string[]>().notNull().default([]),
  favoriteIngredients: jsonb('favorite_ingredients').$type<string[]>().notNull().default([]),
  dislikedIngredients: jsonb('disliked_ingredients').$type<string[]>().notNull().default([]),
  allergies: jsonb('allergies').$type<string[]>().notNull().default([]),
  dietaryRestrictions: jsonb('dietary_restrictions').$type<string[]>().notNull().default([]),
  cookingSkill: text('cooking_skill').notNull().default('intermediate'),
  budgetPreference: text('budget_preference').notNull().default('moderate'),
  preferredCookingTime: integer('preferred_cooking_time').notNull().default(45),
  defaultServings: integer('default_servings').notNull().default(2),
  onboardingCompleted: boolean('onboarding_completed').notNull().default(false),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const userInventory = pgTable('user_inventory', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  nameAr: text('name_ar'),
  category: text('category').notNull().default('Other'),
  quantity: doublePrecision('quantity').notNull().default(1),
  unit: text('unit').notNull().default('pcs'),
  storageLocation: text('storage_location').notNull().default('refrigerator'),
  purchaseDate: text('purchase_date'),
  expirationDate: text('expiration_date'),
  notes: text('notes'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const recipes = pgTable('recipes', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  titleAr: text('title_ar').notNull(),
  description: text('description').notNull(),
  descriptionAr: text('description_ar').notNull(),
  cuisine: text('cuisine').notNull(),
  cuisineAr: text('cuisine_ar').notNull(),
  mealType: text('meal_type').notNull(),
  difficulty: text('difficulty').notNull(),
  prepTime: integer('prep_time').notNull(),
  cookTime: integer('cook_time').notNull(),
  servings: integer('servings').notNull(),
  imageUrl: text('image_url'),
  ingredients: jsonb('ingredients').notNull(),
  instructions: jsonb('instructions').notNull(),
  nutrition: jsonb('nutrition').notNull(),
  dietaryTags: jsonb('dietary_tags').$type<string[]>().notNull().default([]),
  allergens: jsonb('allergens').$type<string[]>().notNull().default([]),
  equipment: jsonb('equipment').$type<string[]>().notNull().default([]),
  estimatedCostUsd: doublePrecision('estimated_cost_usd'),
  foodSafetyNotes: text('food_safety_notes'),
  foodSafetyNotesAr: text('food_safety_notes_ar'),
  sourceType: text('source_type').notNull().default('curated'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const dailyRecommendations = pgTable('daily_recommendations', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  recipeSlug: text('recipe_slug').notNull(),
  recommendationDate: text('recommendation_date').notNull(),
  timezone: text('timezone').notNull().default('UTC'),
  reason: text('reason'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const favorites = pgTable('favorites', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  recipeSlug: text('recipe_slug').notNull(),
  recipeSnapshot: jsonb('recipe_snapshot'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const cookingSessions = pgTable('cooking_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  recipeSlug: text('recipe_slug').notNull(),
  currentStep: integer('current_step').notNull().default(0),
  completedSteps: jsonb('completed_steps').$type<number[]>().notNull().default([]),
  startedAt: timestamp('started_at').notNull().defaultNow(),
  completedAt: timestamp('completed_at'),
});

export const shoppingListItems = pgTable('shopping_list_items', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  ingredientName: text('ingredient_name').notNull(),
  ingredientNameAr: text('ingredient_name_ar'),
  quantity: doublePrecision('quantity').notNull().default(1),
  unit: text('unit').notNull().default('pcs'),
  category: text('category').notNull().default('Other'),
  purchased: boolean('purchased').notNull().default(false),
  sourceRecipeSlug: text('source_recipe_slug'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const mealPlans = pgTable('meal_plans', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  planDate: text('plan_date').notNull(),
  mealType: text('meal_type').notNull(),
  recipeSlug: text('recipe_slug').notNull(),
  recipeTitle: text('recipe_title').notNull(),
  recipeTitleAr: text('recipe_title_ar'),
  servings: integer('servings').notNull().default(2),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const userRecipeFeedback = pgTable('user_recipe_feedback', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  recipeSlug: text('recipe_slug').notNull(),
  rating: integer('rating'),
  feedbackType: text('feedback_type').notNull(),
  notes: text('notes'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const aiChefMessages = pgTable('ai_chef_messages', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  sessionKey: text('session_key').notNull().default('default'),
  role: text('role').notNull(),
  content: text('content').notNull(),
  recipeSlug: text('recipe_slug'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});
