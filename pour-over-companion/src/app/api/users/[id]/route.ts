import { forbidden, unauthorized, userFromRequest } from "@/lib/auth";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";

type Params = { params: Promise<{ id: string }> };

/** Admin-only: update a user's role and/or password. */
export async function PATCH(req: Request, { params }: Params): Promise<Response> {
  const me = userFromRequest(req);
  if (!me) return unauthorized();
  if (me.role !== "admin") return forbidden();

  const { id } = await params;
  const targetId = Number(id);
  const body = (await req.json().catch(() => null)) as { role?: string; password?: string };

  const target = db.prepare("SELECT id FROM users WHERE id = ?").get(targetId);
  if (!target) return Response.json({ error: "not_found" }, { status: 404 });

  if (body?.role) {
    if (body.role !== "admin" && body.role !== "member") {
      return Response.json({ error: "invalid_role" }, { status: 400 });
    }
    // Admins cannot demote themselves — avoids locking out the last admin.
    if (targetId === me.id && body.role !== "admin") {
      return Response.json({ error: "cannot_demote_self" }, { status: 400 });
    }
    db.prepare("UPDATE users SET role = ? WHERE id = ?").run(body.role, targetId);
  }
  if (body?.password) {
    if (body.password.length < 8) return Response.json({ error: "weak_password" }, { status: 400 });
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(body.password), targetId);
    // Changing a password revokes all that user's sessions.
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(targetId);
  }
  return Response.json({ ok: true });
}

/** Admin-only: delete a user (cascades sessions + their data). */
export async function DELETE(req: Request, { params }: Params): Promise<Response> {
  const me = userFromRequest(req);
  if (!me) return unauthorized();
  if (me.role !== "admin") return forbidden();

  const { id } = await params;
  const targetId = Number(id);
  if (targetId === me.id) return Response.json({ error: "cannot_delete_self" }, { status: 400 });

  const target = db.prepare("SELECT id FROM users WHERE id = ?").get(targetId);
  if (!target) return Response.json({ error: "not_found" }, { status: 404 });

  db.prepare("DELETE FROM users WHERE id = ?").run(targetId);
  return Response.json({ ok: true });
}
