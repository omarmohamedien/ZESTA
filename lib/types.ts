export type Language = 'en' | 'ar';
export type ThemeMode = 'light' | 'dark';
export type MeasurementSystem = 'metric' | 'imperial';

export type IngredientCategory =
  | 'Vegetables'
  | 'Fruits'
  | 'Meat'
  | 'Poultry'
  | 'Seafood'
  | 'Dairy'
  | 'Grains'
  | 'Legumes'
  | 'Spices'
  | 'Oils'
  | 'Sauces'
  | 'Baking'
  | 'Other';

export type StorageLocation = 'refrigerator' | 'freezer' | 'pantry' | 'other';

export type CookingSkill = 'beginner' | 'intermediate' | 'advanced';
export type BudgetPreference = 'budget' | 'moderate' | 'premium';
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type DifficultyLevel = 'easy' | 'medium' | 'hard';

export interface InventoryItem {
  id: string;
  name: string;
  nameAr?: string;
  category: IngredientCategory;
  quantity: number;
  unit: string;
  storageLocation: StorageLocation;
  purchaseDate?: string;
  expirationDate?: string;
  notes?: string;
  updatedAt?: string;
}

export interface RecipeIngredient {
  name: string;
  nameAr: string;
  quantity: number;
  unit: string;
  unitAr: string;
  category: IngredientCategory;
  essential?: boolean;
  aliases?: string[];
  substitutes?: Array<{
    name: string;
    nameAr: string;
    effect: string;
    effectAr: string;
    allergens?: string[];
    dietary?: string[];
  }>;
}

export interface RecipeStep {
  stepNumber: number;
  title: string;
  titleAr: string;
  instruction: string;
  instructionAr: string;
  durationMinutes: number;
  ingredientsNeeded: string[];
  ingredientsNeededAr: string[];
  tip?: string;
  tipAr?: string;
}

export interface RecipeNutrition {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodium: number;
  isEstimated: boolean;
}

export interface Recipe {
  slug: string;
  title: string;
  titleAr: string;
  description: string;
  descriptionAr: string;
  cuisine: string;
  cuisineAr: string;
  mealType: MealType;
  difficulty: DifficultyLevel;
  prepTime: number;
  cookTime: number;
  servings: number;
  imageUrl: string | null;
  ingredients: RecipeIngredient[];
  instructions: RecipeStep[];
  nutrition: RecipeNutrition;
  dietaryTags: string[];
  allergens: string[];
  equipment: string[];
  estimatedCostUsd: number;
  foodSafetyNotes?: string;
  foodSafetyNotesAr?: string;
  sourceType: 'curated' | 'ai_generated';
}

export interface UserPreferences {
  cuisines: string[];
  favoriteIngredients: string[];
  dislikedIngredients: string[];
  allergies: string[];
  dietaryRestrictions: string[];
  cookingSkill: CookingSkill;
  budgetPreference: BudgetPreference;
  preferredCookingTime: number;
  defaultServings: number;
  onboardingCompleted: boolean;
}

export interface UserProfile {
  displayName: string;
  email?: string;
  avatarUrl?: string;
  preferredLanguage: Language;
  timezone: string;
  measurementSystem: MeasurementSystem;
  notificationsEnabled: boolean;
}

export interface ShoppingListItem {
  id: string;
  ingredientName: string;
  ingredientNameAr?: string;
  quantity: number;
  unit: string;
  category: IngredientCategory;
  purchased: boolean;
  sourceRecipeSlug?: string;
}

export interface MealPlanEntry {
  id: string;
  planDate: string; // YYYY-MM-DD
  mealType: MealType;
  recipeSlug: string;
  recipeTitle: string;
  recipeTitleAr?: string;
  servings: number;
}

export interface CookingSessionState {
  recipeSlug: string;
  currentStep: number;
  completedSteps: number[];
  startedAt: string;
  completedAt?: string;
}

export interface CookingTimer {
  id: string;
  recipeSlug: string;
  label: string;
  durationSeconds: number;
  remainingSeconds: number;
  running: boolean;
  lastTickAt: number;
}

export interface RecipeFeedbackEntry {
  recipeSlug: string;
  rating?: number;
  feedbackType: 'cooked' | 'liked' | 'disliked' | 'saved';
  notes?: string;
  createdAt: string;
}

export interface AiChefMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  recipeSlug?: string;
  createdAt: string;
}

export interface DailyRecommendationRecord {
  date: string;
  recipeSlug: string;
  reason?: string;
}

export interface ZestaWorkspaceState {
  profile: UserProfile;
  preferences: UserPreferences;
  inventory: InventoryItem[];
  favorites: string[];
  generatedRecipes: Recipe[];
  shoppingList: ShoppingListItem[];
  mealPlans: MealPlanEntry[];
  cookingSessions: Record<string, CookingSessionState>;
  feedback: RecipeFeedbackEntry[];
  dailyRecommendation: DailyRecommendationRecord | null;
  chefMessages: AiChefMessage[];
}

export interface ExpirationAssessment {
  status: 'fresh' | 'expiring_soon' | 'expires_today' | 'expired' | 'no_date';
  daysRemaining: number | null;
}

export interface SubstitutionSuggestion {
  missingIngredient: string;
  missingIngredientAr: string;
  alternatives: Array<{
    name: string;
    nameAr: string;
    effect: string;
    effectAr: string;
  }>;
}

export interface RecipeMatchResult {
  recipe: Recipe;
  tier: 'ready' | 'almost' | 'creative';
  compatibilityPercent: number;
  matchedIngredients: string[];
  missingEssentialCount: number;
  missingIngredients: RecipeIngredient[];
  usesExpiringCount: number;
  substitutions: SubstitutionSuggestion[];
  preferenceBonus: number;
}

export interface FridgeScanItem {
  name: string;
  nameAr: string;
  category: IngredientCategory;
  confidence: 'high' | 'uncertain' | 'unrecognized';
  reason?: string;
  reasonAr?: string;
  suggestedStorageLocation: StorageLocation;
}

export interface FridgeScanResult {
  highConfidence: FridgeScanItem[];
  uncertain: FridgeScanItem[];
  unrecognized: string[];
  summary: string;
  modelUsed: string;
}

export interface IngredientTriageDecision {
  category: IngredientCategory;
  categoryConfidence: number;
  storageLocation: StorageLocation;
  storageConfidence: number;
  needsColdChain: boolean;
  coldChainProbability: number;
  perishabilityScore: number; // 0-100 normalized
  perishabilityLabel: string;
  modelUsed: string;
}

export interface RecipeDecisionScore {
  recipeSlug: string;
  fitScore: number; // 0-100 normalized
  fitConfidence: number;
  fitLabel: string;
  safetyProbability: number; // 0.01 - 0.99
  isAllergyDietSafe: boolean;
  occasion: 'quick_weeknight' | 'meal_prep_batch' | 'comfort_dinner' | 'light_healthy' | 'other';
  occasionConfidence: number;
}

export interface FridgePhotoGateDecision {
  containsFoodProbability: number;
  containsFood: boolean;
  spoilageRiskProbability: number;
  spoilageFlagged: boolean;
  stockScore: number; // 0-100 normalized
  stockLabel: string;
  modelUsed: string;
}
