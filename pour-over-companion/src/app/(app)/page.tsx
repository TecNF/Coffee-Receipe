"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Recipe } from "@/lib/types";
import { useI18n } from "@/lib/i18n";
import { BrewTimer } from "@/components/BrewTimer";

export default function Home() {
  const { t } = useI18n();
  const router = useRouter();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/recipes");
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (!res.ok) throw new Error();
      setRecipes((await res.json()) as Recipe[]);
      setError(null);
    } catch {
      setError(t("error.network"));
    } finally {
      setLoaded(true);
    }
  }, [t, router]);

  useEffect(() => {
    // Defer via microtask: setState must not run synchronously in an effect.
    queueMicrotask(() => void load());
  }, [load]);

  // Refresh recipe list after a brew is saved (same event the timer dispatches).
  useEffect(() => {
    const onUpdate = () => void load();
    window.addEventListener("brew-saved", onUpdate);
    return () => window.removeEventListener("brew-saved", onUpdate);
  }, [load]);

  const selected = recipes.find((r) => r.id === selectedId) ?? recipes[0] ?? null;

  if (!loaded) return <p className="mt-16 text-center text-stone-500">{t("common.loading")}</p>;

  if (error) return <p className="mt-16 text-center text-sm text-red-400">{error}</p>;

  if (recipes.length === 0) {
    return (
      <div className="mt-16 text-center">
        <p className="text-6xl">☕</p>
        <h1 className="mt-4 text-xl font-semibold">{t("home.empty.title")}</h1>
        <p className="mt-2 text-sm text-stone-400">{t("home.empty.desc")}</p>
        <Link
          href="/recipes/new"
          className="mt-6 inline-block rounded-xl bg-amber-500 px-6 py-3 font-semibold text-stone-950"
        >
          {t("home.empty.cta")}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">{t("nav.brew")}</h1>
        <Link href="/recipes/new" className="text-sm text-amber-400 hover:text-amber-300">
          {t("home.newRecipe")}
        </Link>
      </header>

      {recipes.length > 1 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {recipes.map((r) => (
            <button
              key={r.id}
              onClick={() => setSelectedId(r.id ?? null)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm transition ${
                selected?.id === r.id
                  ? "bg-amber-500 text-stone-950"
                  : "bg-stone-800 text-stone-300 hover:bg-stone-700"
              }`}
            >
              {r.name}
            </button>
          ))}
        </div>
      )}

      {selected && (
        <>
          <div className="grid grid-cols-3 gap-2 text-center">
            <Stat label={t("home.stat.dose")} value={`${selected.doseG}g`} />
            <Stat label={t("home.stat.ratio")} value={`1:${selected.ratio}`} />
            <Stat
              label={t("home.stat.water")}
              value={`${Math.round(selected.doseG * selected.ratio)}ml`}
            />
          </div>
          <p className="-mt-3 text-center text-xs text-stone-500">
            {t("home.meta", { temp: selected.tempC, grind: selected.grind })}
          </p>

          <BrewTimer recipe={selected} />
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-stone-900 p-3">
      <p className="text-xs text-stone-500">{label}</p>
      <p className="mt-0.5 text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}
