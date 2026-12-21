import { forbidden, unauthorized, userFromRequest } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Bean } from "@/lib/types";
import { rowToBean } from "../route";

type Params = { params: Promise<{ id: string }> };

function ownedRow(id: number) {
  return db.prepare("SELECT * FROM beans WHERE id = ?").get(id) as Parameters<typeof rowToBean>[0] | undefined;
}

export async function PUT(req: Request, { params }: Params): Promise<Response> {
  const user = userFromRequest(req);
  if (!user) return unauthorized();
  const { id } = await params;

  const existing = ownedRow(Number(id));
  if (!existing) return Response.json({ error: "not_found" }, { status: 404 });
  if (existing.user_id !== user.id && user.role !== "admin") return forbidden();

  const body = (await req.json().catch(() => null)) as Partial<Bean> | null;
  if (!body?.name?.trim()) return Response.json({ error: "invalid_bean" }, { status: 400 });

  db.prepare(
    `UPDATE beans SET name = ?, origin = ?, roast_level = ?, roast_date = ?, notes = ?, finished = ?
     WHERE id = ?`
  ).run(
    body.name.trim(),
    body.origin ?? null,
    body.roastLevel ?? null,
    body.roastDate ?? null,
    body.notes ?? null,
    body.finished ? 1 : 0,
    Number(id)
  );
  return Response.json(rowToBean(ownedRow(Number(id))!));
}

export async function DELETE(req: Request, { params }: Params): Promise<Response> {
  const user = userFromRequest(req);
  if (!user) return unauthorized();
  const { id } = await params;

  const existing = ownedRow(Number(id));
  if (!existing) return Response.json({ error: "not_found" }, { status: 404 });
  if (existing.user_id !== user.id && user.role !== "admin") return forbidden();

  db.prepare("DELETE FROM beans WHERE id = ?").run(Number(id));
  return Response.json({ ok: true });
}
