import { CURATED_RECIPES } from '@/lib/curated-recipes';

export function generateStaticParams() {
  return CURATED_RECIPES.map((recipe) => ({ slug: recipe.slug }));
}

export default function RecipeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
