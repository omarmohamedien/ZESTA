import { CURATED_RECIPES } from '@/lib/curated-recipes';

export function generateStaticParams() {
  return CURATED_RECIPES.map((recipe) => ({ recipeId: recipe.slug }));
}

export default function CookingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
