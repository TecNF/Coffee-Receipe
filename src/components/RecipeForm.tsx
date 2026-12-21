"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { defaultPours } from "@/lib/brewing";
import type { Bean, PourStep, Recipe } from "@/lib/types";
import { useI18n } from "@/lib/i18n";

export function RecipeForm({ initial }: { initial?: Recipe }) {
  const { t } = useI18n();
  const router = useRouter();
  const [name, setName] = useState(initial?.name ?? "V60");
  const [doseG, setDoseG] = useState(initial?.doseG ?? 15);
  const [ratio, setRatio] = useState(initial?.ratio ?? 16);
  const [tempC, setTempC] = useState(initial?.tempC ?? 93);
  const [grind, setGrind] = useState(initial?.grind ?? "medium-fine");
  const [beanId, setBeanId] = useState<number | undefined>(initial?.beanId);
  const [beans, setBeans] = useState<Bean[]>([]);
  const [pours, setPours] = useState<PourStep[]>(initial?.pours ?? defaultPours(15, 16));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/beans")
      .then((r) => (r.ok ? r.json() : []))
      .then((data: Bean[]) => setBeans(data.filter((b) => !b.finished)))
      .catch(() => setBeans([]));
  }, []);

  const regenerate = () => setPours(defaultPours(Number(doseG) || 15, Number(ratio) || 16));

  const updatePour = (i: number, patch: Partial<PourStep>) =>
    setPours((prev) => prev.map((p, idx) => (idx === i ? { ...p, ...patch } : p)));

  const addPour = () =>
    setPours((prev) => [
      ...prev,
      { label: `Pour ${prev.length}`, timeSec: (prev.at(-1)?.timeSec ?? 0) + 60, waterMl: 50 },
    ]);

  const save = async () => {
    if (!name.trim() || saving) return;
    setSaving(true);
    setError(null);
    const recipe: Recipe = {
      name: name.trim(),
      doseG: Number(doseG),
      ratio: Number(ratio),
      tempC: Number(tempC),
      grind: grind.trim(),
      pours: pours
        .map((p) => ({ ...p, timeSec: Number(p.timeSec), waterMl: Number(p.waterMl) }))
        .sort((a, b) => a.timeSec - b.timeSec),
      beanId,
    };
    try {
      const res = await fetch(initial?.id ? `/api/recipes/${initial.id}` : "/api/recipes", {
        method: initial?.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(recipe),
      });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (!res.ok) throw new Error();
      router.push("/recipes");
      router.refresh();
    } catch {
      setError(t("error.generic"));
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!initial?.id) return;
    if (!confirm(t("recipes.confirmDelete"))) return;
    try {
      await fetch(`/api/recipes/${initial.id}`, { method: "DELETE" });
      router.push("/recipes");
      router.refresh();
    } catch {
      setError(t("error.generic"));
    }
  };

  const total = Math.round((Number(doseG) || 0) * (Number(ratio) || 0));
  const lastPour = pours.length ? Math.max(...pours.map((p) => Number(p.timeSec) || 0)) : 0;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">
        {initial ? t("recipes.editTitle") : t("recipes.newTitle")}
      </h1>

      <Field label={t("recipes.field.name")}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputCls}
          placeholder={t("recipes.namePlaceholder")}
        />
      </Field>

      <div className="grid grid-cols-3 gap-3">
        <Field label={t("recipes.field.dose")}>
          <input
            type="number"
            value={doseG}
            onChange={(e) => setDoseG(Number(e.target.value))}
            className={inputCls}
          />
        </Field>
        <Field label={t("recipes.field.ratio")}>
          <input
            type="number"
            value={ratio}
            onChange={(e) => setRatio(Number(e.target.value))}
            className={inputCls}
          />
        </Field>
        <Field label={t("recipes.field.temp")}>
          <input
            type="number"
            value={tempC}
            onChange={(e) => setTempC(Number(e.target.value))}
            className={inputCls}
          />
        </Field>
      </div>

      <div className="rounded-xl bg-stone-900 p-3 text-center text-sm text-stone-300">
        {t("recipes.totalWater", { ml: total })}
      </div>

      <Field label={t("recipes.field.grind")}>
        <input
          value={grind}
          onChange={(e) => setGrind(e.target.value)}
          className={inputCls}
          placeholder={t("recipes.grindPlaceholder")}
        />
      </Field>

      <Field label={t("recipes.field.bean")}>
        <select
          value={beanId ?? ""}
          onChange={(e) => setBeanId(e.target.value ? Number(e.target.value) : undefined)}
          className={inputCls}
        >
          <option value="">{t("recipes.field.none")}</option>
          {beans.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </Field>

      <div className="rounded-2xl border border-stone-800 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-400">
            {t("recipes.pourSchedule")}
          </h2>
          <button onClick={regenerate} className="text-xs text-amber-400 hover:text-amber-300">
            {t("recipes.auto")}
          </button>
        </div>

        <ul className="mt-3 space-y-2">
          {pours.map((p, i) => (
            <li key={i} className="flex items-center gap-2">
              <input
                value={p.label}
                onChange={(e) => updatePour(i, { label: e.target.value })}
                className="min-w-0 flex-1 rounded-lg border border-stone-700 bg-stone-950 px-2.5 py-2 text-sm outline-none focus:border-amber-600"
              />
              <input
                type="number"
                value={p.timeSec}
                onChange={(e) => updatePour(i, { timeSec: Number(e.target.value) })}
                className="w-16 rounded-lg border border-stone-700 bg-stone-950 px-2 py-2 text-sm tabular-nums outline-none focus:border-amber-600"
                aria-label={t("recipes.ariaTime")}
              />
              <input
                type="number"
                value={p.waterMl}
                onChange={(e) => updatePour(i, { waterMl: Number(e.target.value) })}
                className="w-16 rounded-lg border border-stone-700 bg-stone-950 px-2 py-2 text-sm tabular-nums outline-none focus:border-amber-600"
                aria-label={t("recipes.ariaWater")}
              />
              <button
                onClick={() => setPours((prev) => prev.filter((_, idx) => idx !== i))}
                className="text-stone-600 hover:text-red-400"
                aria-label={t("recipes.ariaRemove")}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>

        <button onClick={addPour} className="mt-3 text-sm text-amber-400 hover:text-amber-300">
          {t("recipes.addPour")}
        </button>

        <p className="mt-3 text-xs text-stone-500">{t("recipes.timeHint", { sec: lastPour + 45 })}</p>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="flex gap-2">
        <button
          onClick={save}
          disabled={saving}
          className="flex-1 rounded-xl bg-amber-500 py-3 font-semibold text-stone-950 disabled:opacity-50"
        >
          {saving ? t("common.saving") : t("recipes.save")}
        </button>
        {initial?.id && (
          <button
            onClick={remove}
            className="rounded-xl border border-red-900 px-4 text-red-400 hover:bg-red-950"
          >
            {t("common.delete")}
          </button>
        )}
      </div>
    </div>
  );
}

const inputCls =
  "w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2.5 text-sm outline-none focus:border-amber-600";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-stone-500">
        {label}
      </span>
      {children}
    </label>
  );
}
