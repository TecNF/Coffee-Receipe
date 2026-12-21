"use client";

import { useEffect, useState } from "react";
import { db, type Brew } from "@/lib/db";

function fmtDate(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function LogPage() {
  const [brews, setBrews] = useState<Brew[]>([]);
  const [filterRecipe, setFilterRecipe] = useState<string>("all");

  const load = () => db.brews.orderBy("startedAt").reverse().toArray().then(setBrews);
  useEffect(() => {
    load();
    const onUpdate = () => load();
    window.addEventListener("brew-saved", onUpdate);
    return () => window.removeEventListener("brew-saved", onUpdate);
  }, []);

  const rated = brews.filter((b) => b.rating);
  const avg = rated.length ? rated.reduce((s, b) => s + (b.rating ?? 0), 0) / rated.length : 0;

  // Group by recipe for "dial-in" insight: which recipe + bean combos score best.
  const byRecipe = new Map<string, { name: string; brews: Brew[] }>();
  brews.forEach((b) => {
    const key = String(b.recipeId ?? "adhoc");
    const entry = byRecipe.get(key) ?? { name: b.recipeSnapshot?.name ?? "Ad hoc", brews: [] };
    entry.brews.push(b);
    byRecipe.set(key, entry);
  });

  const insights = [...byRecipe.entries()]
    .map(([key, v]) => {
      const r = v.brews.filter((b) => b.rating);
      const a = r.length ? r.reduce((s, b) => s + (b.rating ?? 0), 0) / r.length : 0;
      const last = v.brews[0];
      return {
        key,
        name: v.name,
        count: v.brews.length,
        avg: a,
        ratedCount: r.length,
        lastNote: last?.notes,
        lastTags: last?.tasteTags,
      };
    })
    .sort((a, b) => b.avg - a.avg);

  const filtered = brews.filter((b) =>
    filterRecipe === "all" ? true : String(b.recipeId ?? "adhoc") === filterRecipe
  );

  const best = insights[0];

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold">Brew log</h1>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat label="Brews" value={String(brews.length)} />
        <Stat label="Avg rating" value={rated.length ? avg.toFixed(1) : "—"} />
        <Stat label="Recipes" value={String(byRecipe.size)} />
      </div>

      {best && best.ratedCount > 0 && (
        <div className="rounded-2xl border border-amber-900/40 bg-stone-900 p-4">
          <p className="text-xs uppercase tracking-wider text-amber-500">Dial-in insight</p>
          <p className="mt-1 text-sm text-stone-300">
            <strong>{best.name}</strong> is your best performer — avg {best.avg.toFixed(1)}★ over{" "}
            {best.ratedCount} rated brew{best.ratedCount === 1 ? "" : "s"}.
          </p>
          {best.lastTags && best.lastTags.length > 0 && (
            <p className="mt-1 text-xs text-stone-500">Last time: {best.lastTags.join(", ")}</p>
          )}
        </div>
      )}

      {/* Filter chips */}
      {insights.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4">
          <Chip active={filterRecipe === "all"} onClick={() => setFilterRecipe("all")}>
            All
          </Chip>
          {insights.map((i) => (
            <Chip key={i.key} active={filterRecipe === i.key} onClick={() => setFilterRecipe(i.key)}>
              {i.name}
            </Chip>
          ))}
        </div>
      )}

      {brews.length === 0 && (
        <p className="mt-12 text-center text-sm text-stone-400">
          No brews logged yet — run your first guided brew and it&apos;ll land here. ☕
        </p>
      )}

      <ul className="space-y-3">
        {filtered.map((b) => (
          <li key={b.id} className="rounded-2xl border border-stone-800 bg-stone-900 p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{b.recipeSnapshot?.name ?? "Ad hoc brew"}</p>
                <p className="text-xs text-stone-500">
                  {fmtDate(b.startedAt)} · {Math.floor(b.durationSec / 60)}:
                  {(b.durationSec % 60).toString().padStart(2, "0")}
                  {b.beanName ? ` · ${b.beanName}` : ""}
                </p>
              </div>
              {b.rating ? (
                <span className="shrink-0 text-sm text-amber-400">
                  {"★".repeat(b.rating)}
                  <span className="text-stone-600">{"★".repeat(5 - b.rating)}</span>
                </span>
              ) : (
                <span className="shrink-0 text-xs text-stone-600">unrated</span>
              )}
            </div>
            {b.tasteTags && b.tasteTags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {b.tasteTags.map((t) => (
                  <span key={t} className="rounded-full bg-stone-800 px-2 py-0.5 text-xs text-stone-300">
                    {t}
                  </span>
                ))}
              </div>
            )}
            {b.notes && <p className="mt-2 text-xs italic text-stone-400">{b.notes}</p>}
          </li>
        ))}
      </ul>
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

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs transition ${
        active ? "bg-amber-500 text-stone-950" : "bg-stone-800 text-stone-300 hover:bg-stone-700"
      }`}
    >
      {children}
    </button>
  );
}
