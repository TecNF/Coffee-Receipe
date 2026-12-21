"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useChannels } from "@/lib/useChannels";
import type { Channel, ScheduleItem, ScheduleResult } from "@/lib/types";

function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function fmtDay(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86400000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === tomorrow.toDateString()) return "Tomorrow";
  return d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
}

function untilText(iso: string): string {
  const diff = new Date(iso).getTime() - Date.now();
  if (diff <= 0) return "now";
  const mins = Math.round(diff / 60000);
  if (mins < 60) return `in ${mins}m`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `in ${hrs}h ${mins % 60}m`;
  return `in ${Math.round(hrs / 24)}d`;
}

function viewersText(n?: number): string {
  if (n === undefined) return "";
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k watching` : `${n} watching`;
}

export default function SchedulePage() {
  const { channels, loaded } = useChannels();
  const [result, setResult] = useState<ScheduleResult | null>(null);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchSchedule = useCallback(async (chans: Channel[]) => {
    // Yield once before touching state: callers include a60s effect, and
    // react-hooks/set-state-in-effect forbids synchronous setState there.
    await Promise.resolve();
    if (chans.length === 0) {
      setResult({ items: [], errors: [], meta: { mode: "demo", cachedAt: null, quotaCost: 0 } });
      return;
    }
    setFetching(true);
    setError(null);
    try {
      const res = await fetch("/api/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channels: chans }),
      });
      if (!res.ok) throw new Error(`API ${res.status}`);
      setResult((await res.json()) as ScheduleResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load schedule");
    } finally {
      setFetching(false);
    }
  }, []);

  // Load when channels change; auto-refresh every 60s.
  useEffect(() => {
    if (!loaded) return;
    // Kick off via microtask: setState must not run synchronously in an
    // effect body (react-hooks/set-state-in-effect); the interval callback
    // below is already fine because it's an async callback.
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void fetchSchedule(channels);
    });
    timerRef.current = setInterval(() => void fetchSchedule(channels), 60_000);
    return () => {
      cancelled = true;
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [loaded, channels, fetchSchedule]);

  if (!loaded) return <p className="mt-16 text-center text-stone-500">Loading…</p>;

  if (channels.length === 0) {
    return (
      <div className="mt-16 text-center">
        <p className="text-6xl">📺</p>
        <h1 className="mt-4 text-xl font-semibold">No channels yet</h1>
        <p className="mt-2 text-sm text-stone-400">
          Follow your oshi to see live &amp; upcoming streams in one place.
        </p>
        <Link
          href="/channels"
          className="mt-6 inline-block rounded-xl bg-fuchsia-500 px-6 py-3 font-semibold text-white"
        >
          + Add channels
        </Link>
      </div>
    );
  }

  const items = result?.items ?? [];
  const live = items.filter((i) => i.status === "live");
  const upcoming = items.filter((i) => i.status === "upcoming");
  const byChannel = new Map(channels.map((c) => [c.id, c]));

  // Group upcoming by day.
  const groups: { day: string; items: ScheduleItem[] }[] = [];
  for (const item of upcoming) {
    const day = fmtDay(item.start);
    const g = groups.find((x) => x.day === day);
    if (g) g.items.push(item);
    else groups.push({ day, items: [item] });
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Schedule</h1>
        <button
          onClick={() => fetchSchedule(channels)}
          disabled={fetching}
          className="text-sm text-fuchsia-400 hover:text-fuchsia-300 disabled:opacity-50"
        >
          {fetching ? "Refreshing…" : "↻ Refresh"}
        </button>
      </header>

      {result?.meta.mode === "demo" && (
        <div className="rounded-xl border border-amber-800/50 bg-amber-950/40 p-3 text-xs text-amber-200">
          <strong>Demo mode</strong> — no API keys configured, showing sample data. Add keys in{" "}
          <code className="rounded bg-stone-900 px-1">.env.local</code> (see{" "}
          <code className="rounded bg-stone-900 px-1">.env.example</code>) and restart.
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-800 bg-red-950/40 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {result?.errors.map((e) => {
        const ch = byChannel.get(e.channelId);
        return (
          <div key={e.channelId} className="rounded-xl border border-stone-700 bg-stone-900 p-3 text-xs text-stone-400">
            ⚠️ {ch?.name ?? e.channelId}: {e.message}
          </div>
        );
      })}

      {/* LIVE NOW */}
      {live.length > 0 && (
        <section>
          <h2 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-red-400">
            <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-red-500" />
            Live now
          </h2>
          <ul className="space-y-3">
            {live.map((item) => (
              <StreamCard key={item.id} item={item} channel={byChannel.get(item.channelId)} live />
            ))}
          </ul>
        </section>
      )}

      {/* UPCOMING */}
      {groups.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Upcoming
          </h2>
          {groups.map((g) => (
            <div key={g.day}>
              <h3 className="mb-2 text-sm font-medium text-stone-300">{g.day}</h3>
              <ul className="space-y-3">
                {g.items.map((item) => (
                  <StreamCard key={item.id} item={item} channel={byChannel.get(item.channelId)} />
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      {items.length === 0 && !fetching && !error && (
        <p className="mt-12 text-center text-sm text-stone-400">
          Nothing live or scheduled — your oshi might be touching grass 🌿
        </p>
      )}

      <p className="pt-2 text-center text-[10px] text-stone-600">
        {result?.meta.mode === "live-api"
          ? `Live API · ${result.meta.quotaCost} YouTube quota units this refresh · auto every 60s`
          : "Auto-refreshes every 60s"}
      </p>
    </div>
  );
}

function StreamCard({
  item,
  channel,
  live: isLive,
}: {
  item: ScheduleItem;
  channel?: Channel;
  live?: boolean;
}) {
  return (
    <li>
      <a
        href={item.url}
        target="_blank"
        rel="noopener noreferrer"
        className={`block overflow-hidden rounded-2xl border transition hover:brightness-110 ${
          isLive ? "border-red-800 bg-red-950/30" : "border-stone-800 bg-stone-900"
        }`}
      >
        <div className="flex gap-3 p-3">
          {/* Avatar / thumbnail */}
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-stone-800">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.thumbnail ?? channel?.avatar ?? "/globe.svg"}
              alt=""
              className="h-full w-full object-cover"
            />
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold leading-tight">{item.title}</p>
            <p className="mt-1 truncate text-xs text-stone-400">
              {channel?.name ?? "Unknown channel"} · {item.platform === "youtube" ? "YouTube" : "Twitch"}
            </p>
            <p className={`mt-1 text-xs ${isLive ? "font-medium text-red-400" : "text-fuchsia-300"}`}>
              {isLive ? (
                <>
                  🔴 LIVE
                  {item.viewers !== undefined ? ` · ${viewersText(item.viewers)}` : ""}
                </>
              ) : (
                <>
                  {fmtTime(item.start)} · {untilText(item.start)}
                </>
              )}
            </p>
          </div>

          {item.platform === "youtube" && (
            <span className="shrink-0 self-start rounded-md bg-stone-800 px-1.5 py-0.5 text-[10px] text-stone-400">
              YT
            </span>
          )}
          {item.platform === "twitch" && (
            <span className="shrink-0 self-start rounded-md bg-stone-800 px-1.5 py-0.5 text-[10px] text-stone-400">
              TW
            </span>
          )}
        </div>
      </a>
    </li>
  );
}
