"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { db, estimatedBrewSec, totalWaterMl, type Recipe } from "@/lib/db";

export default function RecipesPage() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [beans, setBeans] = useState<{ id?: number; name: string }[]>([]);

  useEffect(() => {
    const load = () => {
      db.recipes.toArray().then(setRecipes);
      db.beans.toArray().then(setBeans);
    };
    load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, []);

  const beanName = (id?: number) => beans.find((b) => b.id === id)?.name;

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Recipes</h1>
        <Link href="/recipes/new" className="text-sm text-amber-400 hover:text-amber-300">
          + New
        </Link>
      </header>

      {recipes.length === 0 && (
        <p className="mt-12 text-center text-sm text-stone-400">
          No recipes yet — make one and it&apos;ll show up here.
        </p>
      )}

      <ul className="space-y-3">
        {recipes.map((r) => (
          <li key={r.id}>
            <Link
              href={`/recipes/${r.id}`}
              className="block rounded-2xl border border-stone-800 bg-stone-900 p-4 transition hover:border-amber-800"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold">{r.name}</span>
                <span className="text-xs text-stone-500">~{estimatedBrewSec(r)}s</span>
              </div>
              <p className="mt-1 text-sm text-stone-400">
                {r.doseG}g · 1:{r.ratio} · {Math.round(totalWaterMl(r))}ml · {r.tempC}°C
              </p>
              <p className="mt-0.5 text-xs text-stone-500">
                {r.grind}
                {beanName(r.beanId) ? ` · ${beanName(r.beanId)}` : ""}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
