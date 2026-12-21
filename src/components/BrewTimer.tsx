"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { estimatedBrewSec } from "@/lib/brewing";
import type { Brew, Recipe } from "@/lib/types";
import { useI18n, type DictKey } from "@/lib/i18n";

function fmt(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/** Taste tags are stored as stable keys; display goes through i18n. */
export const TASTE_TAG_KEYS = [
  "sweet",
  "sour",
  "bitter",
  "balanced",
  "fruity",
  "chocolatey",
  "nutty",
  "floral",
  "weak",
  "strong",
] as const;

export function tagLabel(t: (k: DictKey) => string, tag: string): string {
  return (TASTE_TAG_KEYS as readonly string[]).includes(tag)
    ? t(`tag.${tag}` as DictKey)
    : tag;
}

type Status = "idle" | "running" | "finished";

function beep() {
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch {
    /* audio unavailable */
  }
}

function buzz() {
  navigator.vibrate?.([120, 60, 120]);
}

/** Time source kept outside the component so handlers stay free of direct Date.now calls. */
const nowMs = () => Date.now();

export function BrewTimer({ recipe }: { recipe: Recipe }) {
  const { t } = useI18n();
  const router = useRouter();
  const [status, setStatus] = useState<Status>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [currentIdx, setCurrentIdx] = useState(-1);
  const [rating, setRating] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const startRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastCueRef = useRef(-1);

  const phases = recipe.pours
    .slice()
    .sort((a, b) => a.timeSec - b.timeSec);
  const endSec = estimatedBrewSec(recipe);

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const tick = () => {
    // Phases/endSec are captured when the interval starts; a brew in progress
    // keeps its original schedule even if the recipe prop changes mid-timer.
    const e = (nowMs() - startRef.current) / 1000;
    setElapsed(e);

    let idx = -1;
    phases.forEach((p, i) => {
      if (e >= p.timeSec) idx = i;
    });
    if (idx !== lastCueRef.current) {
      lastCueRef.current = idx;
      setCurrentIdx(idx);
      if (idx >= 0) {
        beep();
        buzz();
      }
    }

    if (e >= endSec) {
      stopTimer();
      setStatus("finished");
      setElapsed(endSec);
      beep();
      buzz();
    }
  };

  const start = () => {
    startRef.current = nowMs();
    lastCueRef.current = -1;
    setElapsed(0);
    setCurrentIdx(-1);
    setStatus("running");
    stopTimer();
    timerRef.current = setInterval(tick, 250);
  };

  const reset = () => {
    stopTimer();
    setStatus("idle");
    setElapsed(0);
    setCurrentIdx(-1);
    lastCueRef.current = -1;
    setRating(0);
    setTags([]);
    setNotes("");
    setSaveError(null);
  };

  useEffect(() => stopTimer, []);

  // Keep screen awake while brewing (if supported).
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let cancelled = false;
    if (status === "running" && "wakeLock" in navigator) {
      navigator.wakeLock
        .request("screen")
        .then((l) => {
          if (cancelled) l.release().catch(() => {});
          else lock = l;
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
      lock?.release().catch(() => {});
    };
  }, [status]);

  const active = currentIdx >= 0 ? phases[currentIdx] : null;
  const nextPour = phases.find((p) => p.timeSec > elapsed);
  const totalWater = Math.round(recipe.doseG * recipe.ratio);
  const waterDone = phases.slice(0, currentIdx + 1).reduce((s, p) => s + p.waterMl, 0);

  const toggleTag = (tag: string) =>
    setTags((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]));

  const saveBrew = async () => {
    if (saving) return;
    setSaving(true);
    setSaveError(null);
    const brew: Brew = {
      recipeId: recipe.id,
      recipeSnapshot: recipe,
      beanId: recipe.beanId,
      startedAt: startRef.current || nowMs(),
      durationSec: Math.round(elapsed),
      rating: rating || undefined,
      tasteTags: tags.length ? tags : undefined,
      notes: notes.trim() || undefined,
    };
    try {
      const res = await fetch("/api/brews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(brew),
      });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (!res.ok) throw new Error();
      window.dispatchEvent(new Event("brew-saved"));
      reset();
    } catch {
      setSaveError(t("error.generic"));
      setSaving(false);
    }
  };

  if (status === "finished") {
    return (
      <div className="rounded-2xl border border-amber-900/40 bg-stone-900 p-5">
        <h2 className="text-lg font-semibold">{t("timer.finishTitle", { time: fmt(endSec) })}</h2>
        <p className="mt-1 text-sm text-stone-400">{t("timer.finishDesc")}</p>

        <div className="mt-3 flex gap-1.5" role="radiogroup" aria-label={t("timer.finishDesc")}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              onClick={() => setRating(n)}
              className={`h-11 flex-1 rounded-xl text-lg transition ${
                n <= rating ? "bg-amber-500 text-stone-950" : "bg-stone-800 text-stone-500"
              }`}
              aria-label={t("timer.stars", { n })}
            >
              ★
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {TASTE_TAG_KEYS.map((tag) => (
            <button
              key={tag}
              onClick={() => toggleTag(tag)}
              className={`rounded-full px-3 py-1.5 text-xs transition ${
                tags.includes(tag)
                  ? "bg-amber-500 text-stone-950"
                  : "bg-stone-800 text-stone-300 hover:bg-stone-700"
              }`}
            >
              {tagLabel(t, tag)}
            </button>
          ))}
        </div>

        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t("timer.notesPlaceholder")}
          rows={3}
          className="mt-4 w-full rounded-xl border border-stone-700 bg-stone-950 p-3 text-sm outline-none focus:border-amber-600"
        />

        {saveError && <p className="mt-2 text-sm text-red-400">{saveError}</p>}

        <div className="mt-4 flex gap-2">
          <button
            onClick={saveBrew}
            disabled={saving}
            className="flex-1 rounded-xl bg-amber-500 py-3 font-semibold text-stone-950 disabled:opacity-50"
          >
            {saving ? t("common.saving") : t("timer.saveBrew")}
          </button>
          <button
            onClick={reset}
            className="rounded-xl border border-stone-700 px-4 text-stone-300 hover:bg-stone-800"
          >
            {t("timer.skip")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-amber-900/40 bg-stone-900 p-5">
      <div className="flex items-baseline justify-between">
        <span className="text-5xl font-light tabular-nums">{fmt(elapsed)}</span>
        <span className="text-sm text-stone-400">/~ {fmt(endSec)}</span>
      </div>

      <div className="mt-3 h-2 overflow-hidden rounded-full bg-stone-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-amber-600 to-amber-400 transition-[width] duration-200"
          style={{ width: `${Math.min(100, (elapsed / endSec) * 100)}%` }}
        />
      </div>

      <div className="mt-4 min-h-[76px] rounded-xl bg-stone-950 p-4">
        {status === "idle" && (
          <p className="text-sm text-stone-400">
            {phases
              .map((p) => t("timer.idleHint", { time: fmt(p.timeSec), label: p.label, ml: p.waterMl }))
              .join(" → ")}
          </p>
        )}
        {status === "running" && active && (
          <>
            <p className="text-xs uppercase tracking-wider text-amber-500">{t("timer.now")}</p>
            <p className="text-lg font-semibold">{t("timer.phase", { label: active.label, ml: active.waterMl })}</p>
            <p className="text-sm text-stone-400">
              {t("timer.poured", { done: waterDone, total: totalWater })}
            </p>
          </>
        )}
        {status === "running" && !active && (
          <p className="text-sm text-stone-400">{t("timer.rinse", { dose: recipe.doseG })}</p>
        )}
        {status === "running" && nextPour && (
          <p className="mt-1 text-sm text-stone-300">
            {t("timer.next", { label: nextPour.label, time: fmt(nextPour.timeSec), ml: nextPour.waterMl })}
          </p>
        )}
      </div>

      <div className="mt-4 flex gap-2">
        {status === "idle" ? (
          <button
            onClick={start}
            className="flex-1 rounded-xl bg-amber-500 py-3.5 text-lg font-semibold text-stone-950 active:scale-[0.98]"
          >
            {t("timer.start")}
          </button>
        ) : (
          <>
            <button
              onClick={reset}
              className="rounded-xl border border-stone-700 px-5 text-stone-300 hover:bg-stone-800"
            >
              {t("timer.abort")}
            </button>
            <button
              onClick={() => {
                stopTimer();
                setStatus("finished");
              }}
              className="flex-1 rounded-xl bg-amber-600 py-3.5 font-semibold text-stone-100"
            >
              {t("timer.finishEarly")}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
