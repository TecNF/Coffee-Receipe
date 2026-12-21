import { unauthorized, userFromRequest } from "@/lib/auth";
import { db } from "@/lib/db";

/**
 * Server-side aggregation over the historical `streams` log, scoped to the
 * channels the logged-in user follows. The client only renders charts.
 */
export async function GET(req: Request): Promise<Response> {
  const user = userFromRequest(req);
  if (!user) return unauthorized();

  const follows = db
    .prepare("SELECT platform, channel_id, name FROM channels WHERE user_id = ?")
    .all(user.id) as { platform: string; channel_id: string; name: string }[];

  if (follows.length === 0) {
    return Response.json({ empty: true });
  }

  const keys = follows.map((f) => `${f.platform}:${f.channel_id}`);
  const keyToName = new Map(keys.map((k, i) => [k, follows[i].name]));

  // Pull observed streams for followed channels (last 90 days).
  const rows = db
    .prepare(
      `SELECT platform, channel_key, ext_id, title, status, start_time, viewers, first_seen
       FROM streams
       WHERE start_time >= datetime('now', '-90 days')
         AND (platform || ':' || channel_key) IN (${keys.map(() => "?").join(",")})`
    )
    .all(...keys) as {
    platform: string;
    channel_key: string;
    ext_id: string;
    title: string;
    status: string;
    start_time: string;
    viewers: number | null;
    first_seen: string;
  }[];

  if (rows.length === 0) {
    return Response.json({ empty: true, follows: follows.length });
  }

  const total = rows.length;
  const live = rows.filter((r) => r.status === "live");
  const upcoming = rows.filter((r) => r.status === "upcoming");

  // Platform split.
  const byPlatform = { youtube: 0, twitch: 0 };
  for (const r of rows) {
    if (r.platform === "youtube") byPlatform.youtube++;
    else if (r.platform === "twitch") byPlatform.twitch++;
  }

  // Streams per week (last 8 weeks).
  const now = Date.now();
  const weeks = Array.from({ length: 8 }, () => 0);
  for (const r of rows) {
    const t = new Date(r.start_time).getTime();
    const weeksAgo = Math.floor((now - t) / (7 * 86400000));
    if (weeksAgo >= 0 && weeksAgo < 8) weeks[7 - weeksAgo]++;
  }

  // Busiest weekday (0 = Sunday).
  const weekdays = [0, 0, 0, 0, 0, 0, 0];
  for (const r of rows) weekdays[new Date(r.start_time).getDay()]++;

  // Top channels by observation count.
  const perChannel = new Map<string, { count: number; viewers: number[] }>();
  for (const r of rows) {
    const k = `${r.platform}:${r.channel_key}`;
    const e = perChannel.get(k) ?? { count: 0, viewers: [] };
    e.count++;
    if (r.status === "live" && r.viewers) e.viewers.push(r.viewers);
    perChannel.set(k, e);
  }
  const topChannels = [...perChannel.entries()]
    .map(([k, v]) => ({
      name: keyToName.get(k) ?? k,
      count: v.count,
      avgViewers: v.viewers.length
        ? Math.round(v.viewers.reduce((a, b) => a + b, 0) / v.viewers.length)
        : null,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  // Average schedule lead time: how far ahead streams appear (upcoming only).
  const leads = upcoming
    .map((r) => (new Date(r.start_time).getTime() - new Date(r.first_seen + "Z").getTime()) / 3600000)
    .filter((h) => h > 0 && h < 24 * 30);
  const avgLeadHours = leads.length ? Math.round((leads.reduce((a, b) => a + b, 0) / leads.length) * 10) / 10 : null;

  return Response.json({
    empty: false,
    stats: { total, live: live.length, upcoming: upcoming.length, channels: follows.length },
    byPlatform,
    weeks,
    weekdays,
    topChannels,
    avgLeadHours,
  });
}
