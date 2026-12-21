import { forbidden, unauthorized, userFromRequest } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Recipe } from "@/lib/types";
import { rowToRecipe } from "../route";

type Params = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Params): Promise<Response> {
  const user = userFromRequest(req);
  if (!user) return unauthorized();
  const { id } = await params;
  const row = db.prepare("SELECT * FROM recipes WHERE id = ? AND user_id = ?").get(Number(id), user.id);
  if (!row) return Response.json({ error: "not_found" }, { status: 404 });
  return Response.json(rowToRecipe(row as never));
}

export async function PUT(req: Request, { params }: Params): Promise<Response> {
  const user = userFromRequest(req);
  if (!user) return unauthorized();
  const { id } = await params;

  const existing = db.prepare("SELECT * FROM recipes WHERE id = ?").get(Number(id)) as
    | { user_id: number }
    | undefined;
  if (!existing) return Response.json({ error: "not_found" }, { status: 404 });
  if (existing.user_id !== user.id && user.role !== "admin") return forbidden();

  const body = (await req.json().catch(() => null)) as Partial<Recipe> | null;
  if (!body?.name?.trim()) return Response.json({ error: "invalid_recipe" }, { status: 400 });

  db.prepare(
    `UPDATE recipes SET name = ?, dose_g = ?, ratio = ?, temp_c = ?, grind = ?, bean_id = ?, pours_json = ?
     WHERE id = ?`
  ).run(
    body.name.trim(),
    body.doseG ?? 15,
    body.ratio ?? 16,
    body.tempC ?? 93,
    body.grind ?? "",
    body.beanId ?? null,
    JSON.stringify(body.pours ?? []),
    Number(id)
  );
  const row = db.prepare("SELECT * FROM recipes WHERE id = ?").get(Number(id));
  return Response.json(rowToRecipe(row as never));
}

export async function DELETE(req: Request, { params }: Params): Promise<Response> {
  const user = userFromRequest(req);
  if (!user) return unauthorized();
  const { id } = await params;

  const existing = db.prepare("SELECT user_id FROM recipes WHERE id = ?").get(Number(id)) as
    | { user_id: number }
    | undefined;
  if (!existing) return Response.json({ error: "not_found" }, { status: 404 });
  if (existing.user_id !== user.id && user.role !== "admin") return forbidden();

  db.prepare("DELETE FROM recipes WHERE id = ?").run(Number(id));
  return Response.json({ ok: true });
}
