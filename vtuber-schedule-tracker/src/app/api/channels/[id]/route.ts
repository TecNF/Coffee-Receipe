import { forbidden, unauthorized, userFromRequest } from "@/lib/auth";
import { db } from "@/lib/db";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(req: Request, { params }: Params): Promise<Response> {
  const user = userFromRequest(req);
  if (!user) return unauthorized();
  const { id } = await params;

  const existing = db.prepare("SELECT user_id FROM channels WHERE id = ?").get(Number(id)) as
    | { user_id: number }
    | undefined;
  if (!existing) return Response.json({ error: "not_found" }, { status: 404 });
  if (existing.user_id !== user.id && user.role !== "admin") return forbidden();

  db.prepare("DELETE FROM channels WHERE id = ?").run(Number(id));
  return Response.json({ ok: true });
}
