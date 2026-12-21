"use client";

import { useEffect, useState } from "react";
import { db, type Recipe } from "@/lib/db";
import { RecipeForm } from "@/components/RecipeForm";

export function EditRecipe({ id }: { id: number }) {
  const [recipe, setRecipe] = useState<Recipe | null | undefined>(undefined);

  useEffect(() => {
    db.recipes.get(id).then((r) => setRecipe(r ?? null));
  }, [id]);

  if (recipe === undefined) return <p className="mt-10 text-center text-stone-500">Loading…</p>;
  if (recipe === null) return <p className="mt-10 text-center text-stone-500">Recipe not found.</p>;

  return <RecipeForm initial={recipe} />;
}
