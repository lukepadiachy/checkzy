import { findCategory } from "./categories";

/** The category's name, or an amber "Needs a category". */
export function CategoryLabel({ categoryId }: { categoryId: string | null }) {
  const category = findCategory(categoryId);
  if (category === undefined) return <span className="text-on-amber-soft">Needs a category</span>;
  return <>{category.label}</>;
}
