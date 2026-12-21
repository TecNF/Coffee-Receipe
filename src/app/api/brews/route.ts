import { unauthorized, userFromRequest } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Brew, Recipe } from "@/lib/types";

interface BrewRow {
  id: number;
  user_id: number;
  recipe_id: number | null;
  recipe_snapshot_json: string;
  bean_id: number | null;
  bean_name: string | null;
  started_at: number;
  duration_sec: number;
  rating: number | null;
  taste_tags_json: string | null;
  notes: string | null;
}

export function rowToBrew(r: BrewRow): Brew {
  return {
    id: r.id,
    userId: r.user_id,
    recipeId: r.recipe_id ?? undefined,
    recipeSnapshot: JSON.parse(r.recipe_snapshot_json) as Recipe,
    beanId: r.bean_id ?? undefined,
    beanName: r.bean_name ?? undefined,
    startedAt: r.started_at,
    durationSec: r.duration_sec,
    rating: r.rating ?? undefined,
    tasteTags: r.taste_tags_json ? (JSON.parse(r.taste_tags_json) as string[]) : undefined,
    notes: r.notes ?? undefined,
  };
}

export async function GET(req: Request): Promise<Response> {
  const user = userFromRequest(req);
  if (!user) return unauthorized();
  const rows = db
    .prepare("SELECT * FROM brews WHERE user_id = ? ORDER BY started_at DESC")
    .all(user.id) as BrewRow[];
  return Response.json(rows.map(rowToBrew));
}

export async function POST(req: Request): Promise<Response> {
  const user = userFromRequest(req);
  if (!user) return unauthorized();

  const body = (await req.json().catch(() => null)) as Partial<Brew> | null;
  if (!body?.recipeSnapshot || typeof body.startedAt !== "number") {
    return Response.json({ error: "invalid_brew" }, { status: 400 });
  }

  const result = db
    .prepare(
      `INSERT INTO brews (user_id, recipe_id, recipe_snapshot_json, bean_id, bean_name,
                          started_at, duration_sec, rating, taste_tags_json, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      user.id,
      body.recipeId ?? null,
      JSON.stringify(body.recipeSnapshot),
      body.beanId ?? null,
      body.beanName ?? null,
      body.startedAt,
      body.durationSec ?? 0,
      body.rating ?? null,
      body.tasteTags?.length ? JSON.stringify(body.tasteTags) : null,
      body.notes ?? null
    );
  const row = db.prepare("SELECT * FROM brews WHERE id = ?").get(result.lastInsertRowid) as BrewRow;
  return Response.json(rowToBrew(row), { status: 201 });
}
