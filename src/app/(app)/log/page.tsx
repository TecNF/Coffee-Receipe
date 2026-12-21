"use client";

import { useEffect, useState } from "react";
import type { Brew } from "@/lib/types";
import { useI18n } from "@/lib/i18n";
import { tagLabel } from "@/components/BrewTimer";

function fmtDate(ms: number, locale: string): string {
  return new Date(ms).toLocaleString(locale, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function LogPage() {
  const { t, locale } = useI18n();
  const [brews, setBrews] = useState<Brew[]>([]);
  const [filterRecipe, setFilterRecipe] = useState<string>("all");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const load = () =>
      fetch("/api/brews")
        .then((r) => (r.ok ? r.json() : []))
        .then((data: Brew[]) => setBrews(data))
        .catch(() => {})
        .finally(() => setLoaded(true));
    load();
    const onUpdate = () => load();
    window.addEventListener("brew-saved", onUpdate);
    return () => window.removeEventListener("brew-saved", onUpdate);
  }, []);

  const rated = brews.filter((b) => b.rating);
  const avg = rated.length ? rated.reduce((s, b) => s + (b.rating ?? 0), 0) / rated.length : 0;

  const byRecipe = new Map<string, { name: string; brews: Brew[] }>();
  brews.forEach((b) => {
    const key = String(b.recipeId ?? "adhoc");
    const entry = byRecipe.get(key) ?? { name: b.recipeSnapshot?.name ?? "—", brews: [] };
    entry.brews.push(b);
    byRecipe.set(key, entry);
  });

  const insights = [...byRecipe.entries()]
    .map(([key, v]) => {
      const r = v.brews.filter((b) => b.rating);
      const a = r.length ? r.reduce((s, b) => s + (b.rating ?? 0), 0) / r.length : 0;
      const last = v.brews[0];
      return { key, name: v.name, avg: a, ratedCount: r.length, lastTags: last?.tasteTags };
    })
    .sort((a, b) => b.avg - a.avg);

  const filtered = brews.filter((b) =>
    filterRecipe === "all" ? true : String(b.recipeId ?? "adhoc") === filterRecipe
  );

  const best = insights[0];

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold">{t("log.title")}</h1>

      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat label={t("log.statBrews")} value={String(brews.length)} />
        <Stat label={t("log.statAvg")} value={rated.length ? avg.toFixed(1) : "—"} />
        <Stat label={t("log.statRecipes")} value={String(byRecipe.size)} />
      </div>

      {best && best.ratedCount > 0 && (
        <div className="rounded-2xl border border-amber-900/40 bg-stone-900 p-4">
          <p className="text-xs uppercase tracking-wider text-amber-500">{t("log.insight")}</p>
          <p className="mt-1 text-sm text-stone-300">
            {best.ratedCount === 1
              ? t("log.insightBody", { name: best.name, avg: best.avg.toFixed(1), n: best.ratedCount })
              : t("log.insightBodyPlural", { name: best.name, avg: best.avg.toFixed(1), n: best.ratedCount })}
          </p>
          {best.lastTags && best.lastTags.length > 0 && (
            <p className="mt-1 text-xs text-stone-500">
              {t("log.insightLast", { tags: best.lastTags.map((x) => tagLabel(t, x)).join(", ") })}
            </p>
          )}
        </div>
      )}

      {insights.length > 1 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          <Chip active={filterRecipe === "all"} onClick={() => setFilterRecipe("all")}>
            {t("log.filterAll")}
          </Chip>
          {insights.map((i) => (
            <Chip key={i.key} active={filterRecipe === i.key} onClick={() => setFilterRecipe(i.key)}>
              {i.name}
            </Chip>
          ))}
        </div>
      )}

      {loaded && brews.length === 0 && (
        <p className="mt-12 text-center text-sm text-stone-400">{t("log.empty")}</p>
      )}

      <ul className="space-y-3">
        {filtered.map((b) => (
          <li key={b.id} className="rounded-2xl border border-stone-800 bg-stone-900 p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{b.recipeSnapshot?.name ?? "—"}</p>
                <p className="text-xs text-stone-500">
                  {fmtDate(b.startedAt, locale)} ·{" "}
                  {t("log.duration", {
                    m: Math.floor(b.durationSec / 60),
                    s: (b.durationSec % 60).toString().padStart(2, "0"),
                  })}
                  {b.beanName ? ` · ${b.beanName}` : ""}
                </p>
              </div>
              {b.rating ? (
                <span className="shrink-0 text-sm text-amber-400">
                  {"★".repeat(b.rating)}
                  <span className="text-stone-600">{"★".repeat(5 - b.rating)}</span>
                </span>
              ) : (
                <span className="shrink-0 text-xs text-stone-600">{t("log.unrated")}</span>
              )}
            </div>
            {b.tasteTags && b.tasteTags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {b.tasteTags.map((tag) => (
                  <span key={tag} className="rounded-full bg-stone-800 px-2 py-0.5 text-xs text-stone-300">
                    {tagLabel(t, tag)}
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
