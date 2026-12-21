"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { estimatedBrewSec, totalWaterMl } from "@/lib/brewing";
import type { Bean, Recipe } from "@/lib/types";
import { useI18n } from "@/lib/i18n";

export default function RecipesPage() {
  const { t } = useI18n();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [beans, setBeans] = useState<Bean[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const load = () => {
      Promise.all([
        fetch("/api/recipes").then((r) => (r.ok ? r.json() : [])),
        fetch("/api/beans").then((r) => (r.ok ? r.json() : [])),
      ])
        .then(([r, b]: [Recipe[], Bean[]]) => {
          setRecipes(r);
          setBeans(b);
        })
        .catch(() => {})
        .finally(() => setLoaded(true));
    };
    load();
    const onUpdate = () => load();
    window.addEventListener("brew-saved", onUpdate);
    return () => window.removeEventListener("brew-saved", onUpdate);
  }, []);

  const beanName = (id?: number) => beans.find((b) => b.id === id)?.name;

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">{t("recipes.title")}</h1>
        <Link href="/recipes/new" className="text-sm text-amber-400 hover:text-amber-300">
          {t("recipes.new")}
        </Link>
      </header>

      {loaded && recipes.length === 0 && (
        <p className="mt-12 text-center text-sm text-stone-400">{t("recipes.empty")}</p>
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
                <span className="text-xs text-stone-500">
                  {t("recipes.est", { sec: estimatedBrewSec(r) })}
                </span>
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
