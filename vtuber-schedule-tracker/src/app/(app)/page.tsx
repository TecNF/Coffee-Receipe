"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Channel, ScheduleItem, ScheduleResult } from "@/lib/types";
import { useI18n, type DictKey } from "@/lib/i18n";

function untilKey(iso: string, t: (k: DictKey, v?: Record<string, string | number>) => string): string {
  const diff = new Date(iso).getTime() - Date.now();
  if (diff <= 0) return t("home.inMin", { m: 0 });
  const mins = Math.round(diff / 60000);
  if (mins < 60) return t("home.inMin", { m: mins });
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return t("home.inHm", { h: hrs, m: mins % 60 });
  return t("home.inD", { d: Math.round(hrs / 24) });
}

function dayLabel(iso: string, t: (k: DictKey) => string): string {
  const d = new Date(iso);
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86400000);
  if (d.toDateString() === today.toDateString()) return t("home.today");
  if (d.toDateString() === tomorrow.toDateString()) return t("home.tomorrow");
  return d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
}

function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

export default function SchedulePage() {
  const { t } = useI18n();
  const router = useRouter();
  const [channels, setChannels] = useState<Channel[]>([]);
  const [result, setResult] = useState<ScheduleResult | null>(null);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Load follows from the server (migrating any legacy localStorage list).
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        // One-time migration from the pre-login localStorage list.
        try {
          const raw = localStorage.getItem("vt-channels:v1");
          if (raw) {
            const legacy = JSON.parse(raw) as Channel[];
            if (Array.isArray(legacy) && legacy.length > 0) {
              await fetch("/api/channels", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ channels: legacy }),
              }).catch(() => {});
            }
            localStorage.removeItem("vt-channels:v1");
          }
        } catch {
          /* ignore corrupted storage */
        }

        const res = await fetch("/api/channels");
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        if (!res.ok) throw new Error();
        if (alive) setChannels((await res.json()) as Channel[]);
      } catch {
        if (alive) setError(t("error.network"));
      } finally {
        if (alive) setLoaded(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [router, t]);

  const fetchSchedule = useCallback(async (chans: Channel[]) => {
    // Yield once before touching state (react-hooks/set-state-in-effect).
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
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (!res.ok) throw new Error(`API ${res.status}`);
      setResult((await res.json()) as ScheduleResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("error.network"));
    } finally {
      setFetching(false);
    }
  }, [router, t]);

  // Auto-refresh every 60s once channels are loaded.
  useEffect(() => {
    if (!loaded) return;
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

  if (!loaded) return <p className="mt-16 text-center text-stone-500">{t("common.loading")}</p>;

  if (channels.length === 0 && loaded) {
    return (
      <div className="mt-16 text-center">
        <p className="text-6xl">📺</p>
        <h1 className="mt-4 text-xl font-semibold">{t("home.empty.title")}</h1>
        <p className="mt-2 text-sm text-stone-400">{t("home.empty.desc")}</p>
        <Link
          href="/channels"
          className="mt-6 inline-block rounded-xl bg-fuchsia-500 px-6 py-3 font-semibold text-white"
        >
          {t("home.empty.cta")}
        </Link>
      </div>
    );
  }

  const items = result?.items ?? [];
  const live = items.filter((i) => i.status === "live");
  const upcoming = items.filter((i) => i.status === "upcoming");
  const byChannel = new Map(channels.map((c) => [c.id, c]));

  const groups: { day: string; items: ScheduleItem[] }[] = [];
  for (const item of upcoming) {
    const day = dayLabel(item.start, t);
    const g = groups.find((x) => x.day === day);
    if (g) g.items.push(item);
    else groups.push({ day, items: [item] });
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">{t("nav.schedule")}</h1>
        <button
          onClick={() => void fetchSchedule(channels)}
          disabled={fetching}
          className="text-sm text-fuchsia-400 hover:text-fuchsia-300 disabled:opacity-50"
        >
          {fetching ? t("home.refreshing") : t("home.refresh")}
        </button>
      </header>

      {result?.meta.mode === "demo" && (
        <div className="rounded-xl border border-amber-800/50 bg-amber-950/40 p-3 text-xs text-amber-200">
          <strong>{t("home.demo")}</strong> — {t("home.demoBody")}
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
          <div
            key={e.channelId}
            className="rounded-xl border border-stone-700 bg-stone-900 p-3 text-xs text-stone-400"
          >
            ⚠️ {ch?.name ?? t("home.unknown")}: {e.message}
          </div>
        );
      })}

      {live.length > 0 && (
        <section>
          <h2 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-red-400">
            <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-red-500" />
            {t("home.liveNow")}
          </h2>
          <ul className="space-y-3">
            {live.map((item) => (
              <StreamCard key={item.id} item={item} channel={byChannel.get(item.channelId)} live />
            ))}
          </ul>
        </section>
      )}

      {groups.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            {t("home.upcoming")}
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
        <p className="mt-12 text-center text-sm text-stone-400">{t("home.nothing")}</p>
      )}

      <p className="pt-2 text-center text-[10px] text-stone-600">
        {result?.meta.mode === "live-api"
          ? t("home.liveNote", { units: result.meta.quotaCost })
          : t("home.autoNote")}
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
  const { t } = useI18n();

  const viewersText = (): string => {
    if (item.viewers === undefined) return "";
    return item.viewers >= 1000
      ? t("home.watchingK", { n: (item.viewers / 1000).toFixed(1) })
      : t("home.watching", { n: item.viewers });
  };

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
              {channel?.name ?? t("home.unknown")} ·{" "}
              {item.platform === "youtube" ? t("channels.platformYouTube") : t("channels.platformTwitch")}
            </p>
            <p className={`mt-1 text-xs ${isLive ? "font-medium text-red-400" : "text-fuchsia-300"}`}>
              {isLive ? (
                <>
                  🔴 {t("home.liveNow")}
                  {item.viewers !== undefined ? ` · ${viewersText()}` : ""}
                </>
              ) : (
                <>
                  {fmtTime(item.start)} · {untilKey(item.start, t)}
                </>
              )}
            </p>
          </div>

          <span className="shrink-0 self-start rounded-md bg-stone-800 px-1.5 py-0.5 text-[10px] text-stone-400">
            {item.platform === "youtube" ? "YT" : "TW"}
          </span>
        </div>
      </a>
    </li>
  );
}
