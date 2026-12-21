"use client";

import { useCallback, useEffect, useState } from "react";
import type { Bean } from "@/lib/types";
import { useI18n } from "@/lib/i18n";

const ROASTS: NonNullable<Bean["roastLevel"]>[] = ["light", "medium", "medium-dark", "dark"];

// Module-level snapshot so render stays pure (react-hooks/purity).
const NOW = Date.now();
const DAY_MS = 86400000;

export default function BeansPage() {
  const { t } = useI18n();
  const [beans, setBeans] = useState<Bean[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Bean | null>(null);

  const load = useCallback(() => {
    fetch("/api/beans")
      .then((r) => (r.ok ? r.json() : []))
      .then((data: Bean[]) => setBeans(data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const open = beans.filter((b) => !b.finished);
  const finished = beans.filter((b) => b.finished);

  const toggleFinished = async (b: Bean) => {
    await fetch(`/api/beans/${b.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...b, finished: !b.finished }),
    }).catch(() => {});
    load();
  };

  const remove = async (b: Bean) => {
    if (!confirm(t("beans.confirmDelete", { name: b.name }))) return;
    await fetch(`/api/beans/${b.id}`, { method: "DELETE" }).catch(() => {});
    load();
  };

  const startEdit = (b: Bean) => {
    setEditing(b);
    setShowForm(true);
  };

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">{t("beans.title")}</h1>
        <button
          onClick={() => {
            setEditing(null);
            setShowForm((s) => !s);
          }}
          className="text-sm text-amber-400 hover:text-amber-300"
        >
          {showForm ? t("common.close") : t("beans.new")}
        </button>
      </header>

      {showForm && (
        <BeanForm
          initial={editing ?? undefined}
          onDone={() => {
            setShowForm(false);
            setEditing(null);
            load();
          }}
        />
      )}

      {open.length === 0 && !showForm && (
        <p className="mt-12 text-center text-sm text-stone-400">{t("beans.empty")}</p>
      )}

      <ul className="space-y-3">
        {open.map((b) => (
          <li key={b.id}>
            <BeanCard bean={b} onToggle={() => toggleFinished(b)} onEdit={() => startEdit(b)} onRemove={() => remove(b)} />
          </li>
        ))}
      </ul>

      {finished.length > 0 && (
        <>
          <h2 className="pt-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
            {t("beans.finished")}
          </h2>
          <ul className="space-y-3">
            {finished.map((b) => (
              <li key={b.id} className="opacity-60">
                <BeanCard bean={b} onToggle={() => toggleFinished(b)} onEdit={() => startEdit(b)} onRemove={() => remove(b)} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function BeanCard({
  bean,
  onToggle,
  onEdit,
  onRemove,
}: {
  bean: Bean;
  onToggle: () => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const { t } = useI18n();
  const days = bean.roastDate
    ? Math.max(0, Math.floor((NOW - new Date(bean.roastDate).getTime()) / DAY_MS))
    : null;

  const roastLabel: Record<NonNullable<Bean["roastLevel"]>, string> = {
    light: t("beans.roast.light"),
    medium: t("beans.roast.medium"),
    "medium-dark": t("beans.roast.mediumDark"),
    dark: t("beans.roast.dark"),
  };

  return (
    <div className="rounded-2xl border border-stone-800 bg-stone-900 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">{bean.name}</p>
          <p className="mt-0.5 text-sm text-stone-400">
            {[bean.origin, bean.roastLevel && roastLabel[bean.roastLevel]].filter(Boolean).join(" · ")}
          </p>
          {days !== null && (
            <p className="mt-1 text-xs text-stone-500">
              {days === 1 ? t("beans.roasted", { days }) : t("beans.roastedPlural", { days })}
              {days < 7 ? t("beans.fresh") : days > 30 ? t("beans.pastPeak") : ""}
            </p>
          )}
          {bean.notes && <p className="mt-1 text-xs italic text-stone-500">{bean.notes}</p>}
        </div>
        <div className="flex shrink-0 gap-2 text-xs">
          <button onClick={onEdit} className="text-amber-400 hover:text-amber-300">
            {t("common.edit")}
          </button>
          <button onClick={onToggle} className="text-stone-400 hover:text-stone-200">
            {bean.finished ? t("beans.reopen") : t("beans.finish")}
          </button>
          <button onClick={onRemove} className="text-stone-600 hover:text-red-400">
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}

function BeanForm({ initial, onDone }: { initial?: Bean; onDone: () => void }) {
  const { t } = useI18n();
  const [name, setName] = useState(initial?.name ?? "");
  const [origin, setOrigin] = useState(initial?.origin ?? "");
  const [roastLevel, setRoastLevel] = useState<Bean["roastLevel"]>(initial?.roastLevel ?? "medium");
  const [roastDate, setRoastDate] = useState(initial?.roastDate ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (!name.trim() || saving) return;
    setSaving(true);
    setError(null);
    const bean: Bean = {
      name: name.trim(),
      origin: origin.trim() || undefined,
      roastLevel,
      roastDate: roastDate || undefined,
      notes: notes.trim() || undefined,
      finished: initial?.finished ?? false,
    };
    try {
      const res = await fetch(initial?.id ? `/api/beans/${initial.id}` : "/api/beans", {
        method: initial?.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bean),
      });
      if (!res.ok) throw new Error();
      onDone();
    } catch {
      setError(t("error.generic"));
      setSaving(false);
    }
  };

  const roastLabel: Record<NonNullable<Bean["roastLevel"]>, string> = {
    light: t("beans.roast.light"),
    medium: t("beans.roast.medium"),
    "medium-dark": t("beans.roast.mediumDark"),
    dark: t("beans.roast.dark"),
  };

  return (
    <div className="space-y-3 rounded-2xl border border-amber-900/40 bg-stone-900 p-4">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={t("beans.formName")}
        className={inputCls}
        autoFocus
      />
      <div className="grid grid-cols-2 gap-3">
        <input
          value={origin}
          onChange={(e) => setOrigin(e.target.value)}
          placeholder={t("beans.formOrigin")}
          className={inputCls}
        />
        <select
          value={roastLevel}
          onChange={(e) => setRoastLevel(e.target.value as Bean["roastLevel"])}
          className={inputCls}
        >
          {ROASTS.map((r) => (
            <option key={r} value={r}>
              {roastLabel[r]}
            </option>
          ))}
        </select>
      </div>
      <label className="block">
        <span className="mb-1 block text-xs text-stone-500">{t("beans.formRoastDate")}</span>
        <input
          type="date"
          value={roastDate}
          onChange={(e) => setRoastDate(e.target.value)}
          className={inputCls}
        />
      </label>
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder={t("beans.formNotes")}
        rows={2}
        className={inputCls}
      />
      {error && <p className="text-sm text-red-400">{error}</p>}
      <div className="flex gap-2">
        <button
          onClick={save}
          disabled={saving}
          className="flex-1 rounded-xl bg-amber-500 py-2.5 text-sm font-semibold text-stone-950 disabled:opacity-50"
        >
          {saving ? t("common.saving") : initial ? t("beans.formUpdate") : t("beans.formAdd")}
        </button>
        <button onClick={onDone} className="rounded-xl border border-stone-700 px-4 text-sm text-stone-300">
          {t("common.cancel")}
        </button>
      </div>
    </div>
  );
}

const inputCls =
  "w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2.5 text-sm outline-none focus:border-amber-600";
