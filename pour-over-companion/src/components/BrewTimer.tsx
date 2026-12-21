"use client";

import { useEffect, useRef, useState } from "react";
import { db, estimatedBrewSec, type Brew, type Recipe } from "@/lib/db";

function fmt(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

const TASTE_TAGS = ["sweet", "sour/acidic", "bitter", "balanced", "fruity", "chocolatey", "nutty", "floral", "weak", "strong"];

type Phase = { kind: "pour" } & Recipe["pours"][number];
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
  const [status, setStatus] = useState<Status>("idle");
  const [elapsed, setElapsed] = useState(0); // seconds, float
  const [currentIdx, setCurrentIdx] = useState(-1); // index of active pour step
  const [rating, setRating] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const startRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastCueRef = useRef(-1);

  const phases: Phase[] = recipe.pours
    .slice()
    .sort((a, b) => a.timeSec - b.timeSec)
    .map((p) => ({ kind: "pour" as const, ...p }));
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

    // Which pour are we in?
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

  const toggleTag = (t: string) =>
    setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));

  const saveBrew = async () => {
    setSaving(true);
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
    await db.brews.add(brew);
    setSaving(false);
    reset();
    setRating(0);
    setTags([]);
    setNotes("");
    // Reflect "brewed" on home via a lightweight event.
    window.dispatchEvent(new Event("brew-saved"));
  };

  if (status === "finished") {
    return (
      <div className="rounded-2xl border border-amber-900/40 bg-stone-900 p-5">
        <h2 className="text-lg font-semibold">☕ Brew finished — {fmt(endSec)}</h2>
        <p className="mt-1 text-sm text-stone-400">How did it taste?</p>

        <div className="mt-3 flex gap-1.5" role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              onClick={() => setRating(n)}
              className={`h-11 flex-1 rounded-xl text-lg transition ${
                n <= rating ? "bg-amber-500 text-stone-950" : "bg-stone-800 text-stone-500"
              }`}
              aria-label={`${n} stars`}
            >
              ★
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {TASTE_TAGS.map((t) => (
            <button
              key={t}
              onClick={() => toggleTag(t)}
              className={`rounded-full px-3 py-1.5 text-xs transition ${
                tags.includes(t)
                  ? "bg-amber-500 text-stone-950"
                  : "bg-stone-800 text-stone-300 hover:bg-stone-700"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notes: grind tweak, pour technique, bean thoughts…"
          rows={3}
          className="mt-4 w-full rounded-xl border border-stone-700 bg-stone-950 p-3 text-sm outline-none focus:border-amber-600"
        />

        <div className="mt-4 flex gap-2">
          <button
            onClick={saveBrew}
            disabled={saving}
            className="flex-1 rounded-xl bg-amber-500 py-3 font-semibold text-stone-950 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save brew"}
          </button>
          <button
            onClick={reset}
            className="rounded-xl border border-stone-700 px-4 text-stone-300 hover:bg-stone-800"
          >
            Skip
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-amber-900/40 bg-stone-900 p-5">
      {/* Elapsed + progress */}
      <div className="flex items-baseline justify-between">
        <span className="text-5xl font-light tabular-nums">{fmt(elapsed)}</span>
        <span className="text-sm text-stone-400">/ ~{fmt(endSec)}</span>
      </div>

      <div className="mt-3 h-2 overflow-hidden rounded-full bg-stone-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-amber-600 to-amber-400 transition-[width] duration-200"
          style={{ width: `${Math.min(100, (elapsed / endSec) * 100)}%` }}
        />
      </div>

      {/* Current instruction */}
      <div className="mt-4 min-h-[76px] rounded-xl bg-stone-950 p-4">
        {status === "idle" && (
          <p className="text-sm text-stone-400">
            {phases.map((p) => `${fmt(p.timeSec)} ${p.label} (${p.waterMl}ml)`).join(" → ")}
          </p>
        )}
        {status === "running" && active && (
          <>
            <p className="text-xs uppercase tracking-wider text-amber-500">Now</p>
            <p className="text-lg font-semibold">
              {active.label} — {active.waterMl}ml
            </p>
            <p className="text-sm text-stone-400">
              {waterDone}/{totalWater}ml poured
            </p>
          </>
        )}
        {status === "running" && !active && (
          <p className="text-sm text-stone-400">Rinse the filter & add {recipe.doseG}g coffee…</p>
        )}
        {status === "running" && nextPour && (
          <p className="mt-1 text-sm text-stone-300">
            Next: {nextPour.label} at {fmt(nextPour.timeSec)} ({nextPour.waterMl}ml)
          </p>
        )}
      </div>

      <div className="mt-4 flex gap-2">
        {status === "idle" ? (
          <button
            onClick={start}
            className="flex-1 rounded-xl bg-amber-500 py-3.5 text-lg font-semibold text-stone-950 active:scale-[0.98]"
          >
            Start brewing
          </button>
        ) : (
          <>
            <button
              onClick={reset}
              className="rounded-xl border border-stone-700 px-5 text-stone-300 hover:bg-stone-800"
            >
              Abort
            </button>
            <button
              onClick={() => setStatus("finished")}
              className="flex-1 rounded-xl bg-amber-600 py-3.5 font-semibold text-stone-100"
            >
              Finish early
            </button>
          </>
        )}
      </div>
    </div>
  );
}
