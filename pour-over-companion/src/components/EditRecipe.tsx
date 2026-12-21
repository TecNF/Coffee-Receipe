"use client";

import { useEffect, useState } from "react";
import type { Recipe } from "@/lib/types";
import { useI18n } from "@/lib/i18n";
import { RecipeForm } from "@/components/RecipeForm";

export function EditRecipe({ id }: { id: number }) {
  const { t } = useI18n();
  const [recipe, setRecipe] = useState<Recipe | null | undefined>(undefined);

  useEffect(() => {
    fetch(`/api/recipes/${id}`)
      .then((r) => (r.ok ? r.json().then((d: Recipe) => setRecipe(d)) : setRecipe(null)))
      .catch(() => setRecipe(null));
  }, [id]);

  if (recipe === undefined) return <p className="mt-10 text-center text-stone-500">{t("common.loading")}</p>;
  if (recipe === null) return <p className="mt-10 text-center text-stone-500">{t("recipes.notFound")}</p>;

  return <RecipeForm initial={recipe} />;
}
