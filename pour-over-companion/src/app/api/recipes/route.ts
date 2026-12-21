import { unauthorized, userFromRequest } from "@/lib/auth";
import { db } from "@/lib/db";
import type { PourStep, Recipe } from "@/lib/types";

interface RecipeRow {
  id: number;
  user_id: number;
  name: string;
  dose_g: number;
  ratio: number;
  temp_c: number;
  grind: string;
  bean_id: number | null;
  pours_json: string;
}

export function rowToRecipe(r: RecipeRow): Recipe {
  return {
    id: r.id,
    userId: r.user_id,
    name: r.name,
    doseG: r.dose_g,
    ratio: r.ratio,
    tempC: r.temp_c,
    grind: r.grind,
    beanId: r.bean_id ?? undefined,
    pours: JSON.parse(r.pours_json) as PourStep[],
  };
}

export async function GET(req: Request): Promise<Response> {
  const user = userFromRequest(req);
  if (!user) return unauthorized();
  const rows = db
    .prepare("SELECT * FROM recipes WHERE user_id = ? ORDER BY id DESC")
    .all(user.id) as RecipeRow[];
  return Response.json(rows.map(rowToRecipe));
}

export async function POST(req: Request): Promise<Response> {
  const user = userFromRequest(req);
  if (!user) return unauthorized();

  const body = (await req.json().catch(() => null)) as Partial<Recipe> | null;
  if (!body?.name?.trim() || typeof body.doseG !== "number" || typeof body.ratio !== "number") {
    return Response.json({ error: "invalid_recipe" }, { status: 400 });
  }

  const result = db
    .prepare(
      `INSERT INTO recipes (user_id, name, dose_g, ratio, temp_c, grind, bean_id, pours_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      user.id,
      body.name.trim(),
      body.doseG,
      body.ratio,
      body.tempC ?? 93,
      body.grind ?? "",
      body.beanId ?? null,
      JSON.stringify(body.pours ?? [])
    );

  const row = db.prepare("SELECT * FROM recipes WHERE id = ?").get(result.lastInsertRowid) as RecipeRow;
  return Response.json(rowToRecipe(row), { status: 201 });
}
