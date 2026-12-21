"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { db, defaultPours, type Bean, type PourStep, type Recipe } from "@/lib/db";

export function RecipeForm({ initial }: { initial?: Recipe }) {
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

  useEffect(() => {
    db.beans.filter((b) => !b.finished).toArray().then(setBeans);
  }, []);

  // Regenerate pours when dose/ratio changes and user hasn't customized (on create only).
  const regenerate = () => setPours(defaultPours(Number(doseG) || 15, Number(ratio) || 16));

  const updatePour = (i: number, patch: Partial<PourStep>) =>
    setPours((prev) => prev.map((p, idx) => (idx === i ? { ...p, ...patch } : p)));

  const addPour = () =>
    setPours((prev) => [
      ...prev,
      { label: `Pour ${prev.length}`, timeSec: (prev.at(-1)?.timeSec ?? 0) + 60, waterMl: 50 },
    ]);

  const save = async () => {
    if (!name.trim()) return;
    setSaving(true);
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
    if (initial?.id) await db.recipes.put({ ...recipe, id: initial.id });
    else await db.recipes.add(recipe);
    router.push("/recipes");
  };

  const remove = async () => {
    if (!initial?.id) return;
    if (!confirm("Delete this recipe?")) return;
    await db.recipes.delete(initial.id);
    router.push("/recipes");
  };

  const total = Math.round((Number(doseG) || 0) * (Number(ratio) || 0));

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">{initial ? "Edit recipe" : "New recipe"}</h1>

      <Field label="Name">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputCls}
          placeholder="V60 · Ethiopia"
        />
      </Field>

      <div className="grid grid-cols-3 gap-3">
        <Field label="Dose (g)">
          <input
            type="number"
            value={doseG}
            onChange={(e) => setDoseG(Number(e.target.value))}
            className={inputCls}
          />
        </Field>
        <Field label="Ratio 1:">
          <input
            type="number"
            value={ratio}
            onChange={(e) => setRatio(Number(e.target.value))}
            className={inputCls}
          />
        </Field>
        <Field label="Temp (°C)">
          <input
            type="number"
            value={tempC}
            onChange={(e) => setTempC(Number(e.target.value))}
            className={inputCls}
          />
        </Field>
      </div>

      <div className="rounded-xl bg-stone-900 p-3 text-center text-sm text-stone-300">
        Total water: <strong className="tabular-nums text-amber-400">{total}ml</strong>
      </div>

      <Field label="Grind setting">
        <input
          value={grind}
          onChange={(e) => setGrind(e.target.value)}
          className={inputCls}
          placeholder="medium-fine · 2.4 on JX"
        />
      </Field>

      <Field label="Bean (optional)">
        <select
          value={beanId ?? ""}
          onChange={(e) => setBeanId(e.target.value ? Number(e.target.value) : undefined)}
          className={inputCls}
        >
          <option value="">— none —</option>
          {beans.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </Field>

      {/* Pour schedule */}
      <div className="rounded-2xl border border-stone-800 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-400">
            Pour schedule
          </h2>
          <button onClick={regenerate} className="text-xs text-amber-400 hover:text-amber-300">
            Auto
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
                aria-label="Start time (seconds)"
              />
              <input
                type="number"
                value={p.waterMl}
                onChange={(e) => updatePour(i, { waterMl: Number(e.target.value) })}
                className="w-16 rounded-lg border border-stone-700 bg-stone-950 px-2 py-2 text-sm tabular-nums outline-none focus:border-amber-600"
                aria-label="Water (ml)"
              />
              <button
                onClick={() => setPours((prev) => prev.filter((_, idx) => idx !== i))}
                className="text-stone-600 hover:text-red-400"
                aria-label="Remove pour"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>

        <button onClick={addPour} className="mt-3 text-sm text-amber-400 hover:text-amber-300">
          + Add pour
        </button>

        <p className="mt-3 text-xs text-stone-500">
          Times are seconds from brew start · est. finish ~
          {(pours.length ? Math.max(...pours.map((p) => Number(p.timeSec) || 0)) : 0) + 45}s
        </p>
      </div>

      <div className="flex gap-2">
        <button
          onClick={save}
          disabled={saving}
          className="flex-1 rounded-xl bg-amber-500 py-3 font-semibold text-stone-950 disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save recipe"}
        </button>
        {initial?.id && (
          <button
            onClick={remove}
            className="rounded-xl border border-red-900 px-4 text-red-400 hover:bg-red-950"
          >
            Delete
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
