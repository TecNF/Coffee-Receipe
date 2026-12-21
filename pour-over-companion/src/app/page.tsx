"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { db, type Recipe } from "@/lib/db";
import { BrewTimer } from "@/components/BrewTimer";

function useRecipes() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  useEffect(() => {
    let alive = true;
    const load = () => db.recipes.toArray().then((r) => alive && setRecipes(r));
    load();
    const onUpdate = () => load();
    window.addEventListener("brew-saved", onUpdate);
    return () => {
      alive = false;
      window.removeEventListener("brew-saved", onUpdate);
    };
  }, []);
  return recipes;
}

export default function Home() {
  const recipes = useRecipes();
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const selected = recipes.find((r) => r.id === selectedId) ?? recipes[0] ?? null;

  if (recipes.length === 0) {
    return (
      <div className="mt-16 text-center">
        <p className="text-6xl">☕</p>
        <h1 className="mt-4 text-xl font-semibold">Welcome to your brew bar</h1>
        <p className="mt-2 text-sm text-stone-400">
          Create your first recipe to start tracking your pour-over ritual.
        </p>
        <Link
          href="/recipes/new"
          className="mt-6 inline-block rounded-xl bg-amber-500 px-6 py-3 font-semibold text-stone-950"
        >
          + New recipe
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Brew</h1>
        <Link href="/recipes/new" className="text-sm text-amber-400 hover:text-amber-300">
          + New recipe
        </Link>
      </header>

      {/* Recipe selector */}
      {recipes.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4">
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
          {/* Recipe summary */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <Stat label="Dose" value={`${selected.doseG}g`} />
            <Stat label="Ratio" value={`1:${selected.ratio}`} />
            <Stat label="Water" value={`${Math.round(selected.doseG * selected.ratio)}ml`} />
          </div>
          <p className="-mt-3 text-center text-xs text-stone-500">
            {selected.tempC}°C · {selected.grind}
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
