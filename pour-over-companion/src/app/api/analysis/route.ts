import { unauthorized, userFromRequest } from "@/lib/auth";
import { db } from "@/lib/db";

/**
 * Server-side aggregation for the Analysis tab. All numbers come from SQL —
 * the client only renders charts. Scoped to the logged-in user's brews.
 */
export async function GET(req: Request): Promise<Response> {
  const user = userFromRequest(req);
  if (!user) return unauthorized();

  const stats = db
    .prepare(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN rating IS NOT NULL THEN 1 ELSE 0 END) AS rated,
              AVG(rating) AS avgRating,
              COUNT(DISTINCT recipe_id) AS recipesUsed
       FROM brews WHERE user_id = ?`
    )
    .get(user.id) as { total: number; rated: number; avgRating: number | null; recipesUsed: number };

  // Rating trend: last 30 rated brews, oldest → newest.
  const trend = db
    .prepare(
      `SELECT started_at AS t, rating FROM brews
       WHERE user_id = ? AND rating IS NOT NULL
       ORDER BY started_at DESC LIMIT 30`
    )
    .all(user.id) as { t: number; rating: number }[];
  trend.reverse();

  // Avg rating per bean (min 1 rated brew).
  const byBean = db
    .prepare(
      `SELECT bean_name AS name, AVG(rating) AS avg, COUNT(*) AS n
       FROM brews
       WHERE user_id = ? AND rating IS NOT NULL AND bean_name IS NOT NULL
       GROUP BY bean_name ORDER BY avg DESC`
    )
    .all(user.id) as { name: string; avg: number; n: number }[];

  // Taste tag frequency.
  const brews = db
    .prepare("SELECT taste_tags_json FROM brews WHERE user_id = ? AND taste_tags_json IS NOT NULL")
    .all(user.id) as { taste_tags_json: string }[];
  const tagCounts = new Map<string, number>();
  for (const b of brews) {
    for (const tag of JSON.parse(b.taste_tags_json) as string[]) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
  }
  const tags = [...tagCounts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count);

  // Brews per weekday (0 = Sunday … 6 = Saturday).
  const allBrews = db.prepare("SELECT started_at FROM brews WHERE user_id = ?").all(user.id) as {
    started_at: number;
  }[];
  const weekdays = [0, 0, 0, 0, 0, 0, 0];
  for (const b of allBrews) weekdays[new Date(b.started_at).getDay()]++;

  // Brews per week (last 8 weeks).
  const now = Date.now();
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const end = now - i * 7 * 86400000;
    const start = end - 7 * 86400000;
    return { weekOffset: i, count: 0, start, end };
  });
  for (const b of allBrews) {
    const w = weeks.find((x) => b.started_at > x.start && b.started_at <= x.end);
    if (w) w.count++;
  }
  weeks.reverse();

  return Response.json({
    stats: {
      total: stats.total,
      rated: stats.rated,
      avgRating: stats.avgRating ?? 0,
      recipesUsed: stats.recipesUsed,
    },
    trend: trend.map((p) => ({ t: p.t, rating: p.rating })),
    byBean: byBean.map((b) => ({ name: b.name, avg: Number(b.avg.toFixed(2)), n: b.n })),
    tags,
    weekdays,
    weeks: weeks.map((w) => ({ count: w.count })),
  });
}
