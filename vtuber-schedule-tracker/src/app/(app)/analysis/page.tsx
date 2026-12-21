"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n";

interface AnalysisData {
  empty?: boolean;
  follows?: number;
  stats?: { total: number; live: number; upcoming: number; channels: number };
  byPlatform?: { youtube: number; twitch: number };
  weeks?: number[];
  weekdays?: number[];
  topChannels?: { name: string; count: number; avgViewers: number | null }[];
  avgLeadHours?: number | null;
}

const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

export default function AnalysisPage() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [data, setData] = useState<AnalysisData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/analysis")
      .then((r) => {
        if (r.status === 401) {
          router.push("/login");
          return null;
        }
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((d: AnalysisData | null) => d && setData(d))
      .catch(() => setError(t("error.network")));
  }, [t, router]);

  if (error) return <p className="mt-16 text-center text-sm text-red-400">{error}</p>;
  if (!data) return <p className="mt-16 text-center text-stone-500">{t("common.loading")}</p>;

  if (data.empty) {
    return (
      <div className="mt-16 text-center">
        <p className="text-6xl">📊</p>
        <p className="mt-4 text-sm text-stone-400">
          {data.follows === 0 ? t("analysis.emptyFollows") : t("analysis.empty")}
        </p>
      </div>
    );
  }

  const s = data.stats!;
  const weekdayLabels = WEEKDAY_KEYS.map((_, i) => {
    const d = new Date(Date.UTC(2024, 0, 7 + i)); // 2024-01-07 is a Sunday
    return new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(d);
  });

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold">{t("analysis.title")}</h1>

      <div className="grid grid-cols-2 gap-2">
        <Card label={t("analysis.cardStreams")} value={String(s.total)} />
        <Card label={t("analysis.cardLive")} value={String(s.live)} />
        <Card label={t("analysis.cardUpcoming")} value={String(s.upcoming)} />
        <Card label={t("analysis.cardChannels")} value={String(s.channels)} />
      </div>

      {/* Platform split */}
      <Section title={t("analysis.byPlatform")}>
        <PlatformSplit youtube={data.byPlatform!.youtube} twitch={data.byPlatform!.twitch} />
      </Section>

      {/* Streams per week */}
      <Section title={t("analysis.weeks")}>
        <BarRow
          values={data.weeks!}
          labels={data.weeks!.map((_, i) => {
            const weeksAgo = data.weeks!.length - 1 - i;
            return weeksAgo === 0 ? t("analysis.week") : `-${weeksAgo}`;
          })}
          color="bg-fuchsia-500/70"
        />
      </Section>

      {/* Weekday */}
      <Section title={t("analysis.weekdays")}>
        <BarRow values={data.weekdays!} labels={weekdayLabels} color="bg-amber-500/80" />
      </Section>

      {/* Top channels */}
      <Section title={t("analysis.topChannels")}>
        <ul className="space-y-2.5">
          {data.topChannels!.map((c) => (
            <li key={c.name} className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate text-stone-200">{c.name}</span>
              <span className="shrink-0 text-xs text-stone-500">
                {t("analysis.nStreams", { n: c.count })} ·{" "}
                {c.avgViewers !== null
                  ? t("analysis.avgViewers", { n: c.avgViewers.toLocaleString(locale) })
                  : t("analysis.noViewers")}
              </span>
            </li>
          ))}
        </ul>
      </Section>

      {/* Lead time */}
      <Section title={t("analysis.lead")}>
        <p className="text-center text-lg font-semibold text-fuchsia-300">
          {data.avgLeadHours !== null && data.avgLeadHours !== undefined
            ? t("analysis.leadValue", { n: data.avgLeadHours })
            : t("analysis.leadNone")}
        </p>
      </Section>
    </div>
  );
}

function Card({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-stone-900 p-3.5">
      <p className="text-xs text-stone-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-stone-800 bg-stone-900 p-4">
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-stone-400">{title}</h2>
      {children}
    </section>
  );
}

function PlatformSplit({ youtube, twitch }: { youtube: number; twitch: number }) {
  const { t } = useI18n();
  const total = Math.max(1, youtube + twitch);
  const pct = (n: number) => Math.round((n / total) * 100);
  return (
    <div className="space-y-2">
      <div className="flex h-4 overflow-hidden rounded-full bg-stone-800">
        <div className="bg-red-500" style={{ width: `${pct(youtube)}%` }} />
        <div className="bg-purple-500" style={{ width: `${pct(twitch)}%` }} />
      </div>
      <div className="flex justify-between text-xs text-stone-400">
        <span>
          🔴 {t("channels.platformYouTube")} · {youtube} ({pct(youtube)}%)
        </span>
        <span>
          🟣 {t("channels.platformTwitch")} · {twitch} ({pct(twitch)}%)
        </span>
      </div>
    </div>
  );
}

function BarRow({
  values,
  labels,
  color,
}: {
  values: number[];
  labels: string[];
  color: string;
}) {
  const max = Math.max(...values, 1);
  return (
    <div className="flex h-28 items-end gap-1.5">
      {values.map((v, i) => (
        <div key={i} className="flex flex-1 flex-col items-center gap-1">
          <span className="text-[10px] text-stone-500">{v || ""}</span>
          <div className={`w-full rounded-t ${color}`} style={{ height: `${Math.max(4, (v / max) * 72)}px` }} />
          <span className="text-[10px] text-stone-400">{labels[i]}</span>
        </div>
      ))}
    </div>
  );
}
