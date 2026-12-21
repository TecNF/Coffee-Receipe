import { unauthorized, userFromRequest } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Bean } from "@/lib/types";

interface BeanRow {
  id: number;
  user_id: number;
  name: string;
  origin: string | null;
  roast_level: string | null;
  roast_date: string | null;
  notes: string | null;
  finished: number;
}

export function rowToBean(r: BeanRow): Bean {
  return {
    id: r.id,
    userId: r.user_id,
    name: r.name,
    origin: r.origin ?? undefined,
    roastLevel: (r.roast_level as Bean["roastLevel"]) ?? undefined,
    roastDate: r.roast_date ?? undefined,
    notes: r.notes ?? undefined,
    finished: Boolean(r.finished),
  };
}

export async function GET(req: Request): Promise<Response> {
  const user = userFromRequest(req);
  if (!user) return unauthorized();
  const rows = db.prepare("SELECT * FROM beans WHERE user_id = ? ORDER BY finished, id DESC").all(user.id) as BeanRow[];
  return Response.json(rows.map(rowToBean));
}

export async function POST(req: Request): Promise<Response> {
  const user = userFromRequest(req);
  if (!user) return unauthorized();

  const body = (await req.json().catch(() => null)) as Partial<Bean> | null;
  if (!body?.name?.trim()) return Response.json({ error: "invalid_bean" }, { status: 400 });

  const result = db
    .prepare(
      `INSERT INTO beans (user_id, name, origin, roast_level, roast_date, notes, finished)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      user.id,
      body.name.trim(),
      body.origin ?? null,
      body.roastLevel ?? null,
      body.roastDate ?? null,
      body.notes ?? null,
      body.finished ? 1 : 0
    );
  const row = db.prepare("SELECT * FROM beans WHERE id = ?").get(result.lastInsertRowid) as BeanRow;
  return Response.json(rowToBean(row), { status: 201 });
}
