"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n";

interface AnalysisData {
  stats: { total: number; rated: number; avgRating: number; recipesUsed: number };
  trend: { t: number; rating: number }[];
  byBean: { name: string; avg: number; n: number }[];
  tags: { tag: string; count: number }[];
  weekdays: number[];
  weeks: { count: number }[];
}

const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

export default function AnalysisPage() {
  const { t, locale, lang } = useI18n();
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

  if (data.stats.total === 0) {
    return (
      <div className="mt-16 text-center">
        <p className="text-6xl">📊</p>
        <p className="mt-4 text-sm text-stone-400">{t("analysis.empty")}</p>
      </div>
    );
  }

  // Localized weekday labels (Intl handles the language for us).
  const weekdayLabels = WEEKDAY_KEYS.map((_, i) => {
    const d = new Date(Date.UTC(2024, 0, 7 + i)); // 2024-01-07 is a Sunday
    return new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(d);
  });

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold">{t("analysis.title")}</h1>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-2">
        <Card label={t("analysis.cardBrews")} value={String(data.stats.total)} />
        <Card
          label={t("analysis.cardAvg")}
          value={data.stats.rated ? data.stats.avgRating.toFixed(1) + "★" : "—"}
        />
        <Card label={t("analysis.cardRecipes")} value={String(data.stats.recipesUsed)} />
        <Card
          label={t("analysis.cardBest")}
          value={data.byBean[0]?.name ?? "—"}
          small={Boolean(data.byBean[0])}
        />
      </div>

      {/* Rating trend */}
      <Section title={t("analysis.trend")}>
        {data.trend.length > 1 ? (
          <RatingTrend points={data.trend} locale={locale} />
        ) : (
          <p className="py-6 text-center text-xs text-stone-500">{t("analysis.noRatings")}</p>
        )}
      </Section>

      {/* Avg rating by bean */}
      <Section title={t("analysis.byBean")}>
        {data.byBean.length > 0 ? (
          <ul className="space-y-2.5">
            {data.byBean.slice(0, 6).map((b) => (
              <li key={b.name}>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="truncate pr-2 text-stone-300">{b.name}</span>
                  <span className="shrink-0 text-stone-500">
                    {b.avg.toFixed(1)}★ · {t("analysis.nBrews", { n: b.n })}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-stone-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-600 to-amber-400"
                    style={{ width: `${(b.avg / 5) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-4 text-center text-xs text-stone-500">{t("analysis.noRatings")}</p>
        )}
      </Section>

      {/* Taste tags */}
      <Section title={t("analysis.tags")}>
        {data.tags.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {data.tags.slice(0, 14).map(({ tag, count }) => {
              const max = data.tags[0].count;
              const intensity = 0.45 + 0.55 * (count / max);
              return (
                <span
                  key={tag}
                  className="rounded-full bg-amber-500/90 px-3 py-1 text-xs font-medium text-stone-950"
                  style={{ opacity: intensity }}
                >
                  {t(`tag.${tag}` as never)} · {count}
                </span>
              );
            })}
          </div>
        ) : (
          <p className="py-4 text-center text-xs text-stone-500">{t("analysis.empty")}</p>
        )}
      </Section>

      {/* Weekday distribution */}
      <Section title={t("analysis.weekdays")}>
        <div className="flex h-28 items-end gap-1.5">
          {data.weekdays.map((count, i) => {
            const max = Math.max(...data.weekdays, 1);
            return (
              <div key={i} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[10px] text-stone-500">{count || ""}</span>
                <div
                  className="w-full rounded-t bg-fuchsia-500/70"
                  style={{ height: `${Math.max(4, (count / max) * 72)}px` }}
                />
                <span className="text-[10px] text-stone-400">{weekdayLabels[i]}</span>
              </div>
            );
          })}
        </div>
      </Section>

      {/* Weekly trend */}
      <Section title={t("analysis.weeks")}>
        <div className="flex h-28 items-end gap-2">
          {data.weeks.map((w, i) => {
            const max = Math.max(...data.weeks.map((x) => x.count), 1);
            const weeksAgo = data.weeks.length - 1 - i;
            return (
              <div key={i} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[10px] text-stone-500">{w.count || ""}</span>
                <div
                  className="w-full rounded-t bg-amber-500/80"
                  style={{ height: `${Math.max(4, (w.count / max) * 72)}px` }}
                />
                <span className="text-[10px] text-stone-400">
                  {weeksAgo === 0 ? t("analysis.week") : `-${weeksAgo}`}
                </span>
              </div>
            );
          })}
        </div>
      </Section>

      <p className="pb-2 text-center text-[10px] text-stone-600" suppressHydrationWarning>
        {lang}
      </p>
    </div>
  );
}

function Card({ label, value, small }: { label: string; value: string; small?: boolean }) {
  return (
    <div className="rounded-xl bg-stone-900 p-3.5">
      <p className="text-xs text-stone-500">{label}</p>
      <p className={`mt-1 font-semibold ${small ? "truncate text-base" : "text-2xl tabular-nums"}`}>
        {value}
      </p>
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

/** Simple SVG line chart: rating over the last N rated brews. */
function RatingTrend({ points, locale }: { points: { t: number; rating: number }[]; locale: string }) {
  const w = 320;
  const h = 110;
  const pad = 14;
  const n = points.length;
  const x = (i: number) => pad + (i / Math.max(1, n - 1)) * (w - pad * 2);
  const y = (rating: number) => h - pad - ((rating - 1) / 4) * (h - pad * 2);

  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.rating).toFixed(1)}`).join(" ");

  const first = new Date(points[0].t).toLocaleDateString(locale, { month: "short", day: "numeric" });
  const last = new Date(points[n - 1].t).toLocaleDateString(locale, { month: "short", day: "numeric" });

  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img">
        {/* gridlines at1..5 */}
        {[1, 2, 3, 4, 5].map((r) => (
          <g key={r}>
            <line x1={pad} x2={w - pad} y1={y(r)} y2={y(r)} stroke="#292524" strokeWidth="1" />
            <text x={2} y={y(r) + 3} fill="#57534e" fontSize="8">
              {r}
            </text>
          </g>
        ))}
        <path d={path} fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinejoin="round" />
        {points.map((p, i) => (
          <circle key={i} cx={x(i)} cy={y(p.rating)} r="2.5" fill="#fbbf24" />
        ))}
      </svg>
      <div className="flex justify-between text-[10px] text-stone-500">
        <span>{first}</span>
        <span>{last}</span>
      </div>
    </div>
  );
}
