import { NextResponse } from "next/server";
import { unauthorized, userFromRequest } from "@/lib/auth";
import { getQuota } from "@/lib/cache";
import { db } from "@/lib/db";
import { fetchYouTubeSchedule, hasYouTubeKey } from "@/lib/youtube";
import { fetchTwitchSchedule, hasTwitchCreds } from "@/lib/twitch";
import type { Channel, ScheduleItem, ScheduleResult } from "@/lib/types";

/**
 * POST { channels: Channel[] } → aggregated live + upcoming items.
 *
 * Providers cache per-channel for 5 min server-side; this route aggregates
 * in parallel and degrades per-channel (one dead API ≠ dead dashboard).
 * With no API keys configured we return deterministic demo data so the
 * UI is fully explorable before you fetch keys.
 *
 * In live-api mode every observed item is upserted into the `streams`
 * table — that history powers the Analysis tab.
 */
export async function POST(req: Request): Promise<Response> {
  const user = userFromRequest(req);
  if (!user) return unauthorized();

  const { channels } = (await req.json().catch(() => ({}))) as { channels?: Channel[] };

  if (!channels?.length) {
    return NextResponse.json({
      items: [],
      errors: [],
      meta: { mode: hasYouTubeKey() || hasTwitchCreds() ? "live-api" : "demo", cachedAt: null, quotaCost: 0 },
    });
  }

  const demo = !hasYouTubeKey() && !hasTwitchCreds();

  if (demo) {
    return NextResponse.json(demoResult(channels));
  }

  const items: ScheduleItem[] = [];
  const errors: ScheduleResult["errors"] = [];
  const quotaBefore = getQuota();

  await Promise.all(
    channels.map(async (ch) => {
      try {
        const fetched =
          ch.platform === "youtube"
            ? hasYouTubeKey()
              ? await fetchYouTubeSchedule(ch.id)
              : []
            : hasTwitchCreds()
              ? await fetchTwitchSchedule(ch.id)
              : [];
        items.push(...fetched);
      } catch (err) {
        errors.push({
          channelId: ch.id,
          message: err instanceof Error ? err.message : "fetch failed",
        });
      }
    })
  );

  // Persist observations for analysis (upsert; refresh last_seen).
  const upsert = db.prepare(
    `INSERT INTO streams (platform, channel_key, ext_id, title, url, status, start_time, end_time, viewers, thumbnail)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (platform, channel_key, ext_id) DO UPDATE SET
       title = excluded.title,
       status = excluded.status,
       end_time = excluded.end_time,
       viewers = COALESCE(excluded.viewers, streams.viewers),
       last_seen = datetime('now')`
  );
  const tx = db.transaction((list: ScheduleItem[]) => {
    for (const it of list) {
      upsert.run(
        it.platform,
        it.channelId,
        it.id,
        it.title,
        it.url,
        it.status,
        it.start,
        it.end ?? null,
        it.viewers ?? null,
        it.thumbnail ?? null
      );
    }
  });
  try {
    tx(items);
  } catch {
    // Analysis history is best-effort; never fail the schedule response.
  }

  items.sort((a, b) => {
    if (a.status !== b.status) return a.status === "live" ? -1 : 1;
    return new Date(a.start).getTime() - new Date(b.start).getTime();
  });

  return NextResponse.json({
    items,
    errors,
    meta: {
      mode: "live-api",
      cachedAt: new Date().toISOString(),
      quotaCost: getQuota() - quotaBefore,
    },
  });
}

/** Deterministic-ish demo data so the dashboard works with zero config. */
function demoResult(channels: Channel[]): ScheduleResult {
  const now = Date.now();
  const items: ScheduleItem[] = [];

  channels.forEach((ch, i) => {
    if (i === 0) {
      items.push({
        id: `demo-live-${ch.id}`,
        channelId: ch.id,
        platform: ch.platform,
        title: "🔴 [DEMO] Late night karaoke with chat!",
        url: ch.url,
        start: new Date(now - 42 * 60 * 1000).toISOString(),
        status: "live",
        viewers: 1234,
      });
    } else {
      items.push({
        id: `demo-up-${ch.id}-1`,
        channelId: ch.id,
        platform: ch.platform,
        title: "[DEMO] Drawing stream — ask me anything",
        url: ch.url,
        start: new Date(now + (2 + i * 3) * 60 * 60 * 1000).toISOString(),
        end: new Date(now + (4 + i * 3) * 60 * 60 * 1000).toISOString(),
        status: "upcoming",
      });
      items.push({
        id: `demo-up-${ch.id}-2`,
        channelId: ch.id,
        platform: ch.platform,
        title: "[DEMO] Weekly zatsudan & announcements",
        url: ch.url,
        start: new Date(now + (26 + i * 5) * 60 * 60 * 1000).toISOString(),
        status: "upcoming",
      });
    }
  });

  items.sort((a, b) => {
    if (a.status !== b.status) return a.status === "live" ? -1 : 1;
    return new Date(a.start).getTime() - new Date(b.start).getTime();
  });

  return {
    items,
    errors: [],
    meta: { mode: "demo", cachedAt: null, quotaCost: 0 },
  };
}
