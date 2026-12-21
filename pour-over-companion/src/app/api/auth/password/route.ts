import { SESSION_COOKIE, unauthorized, userFromRequest } from "@/lib/auth";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";

/**
 * POST { current, next } — change the logged-in user's password.
 * Verifies the current one first, requires8+ chars, then revokes every
 * *other* session of that user (the attacker with a leaked password loses access).
 */
export async function POST(req: Request): Promise<Response> {
  const user = userFromRequest(req);
  if (!user) return unauthorized();

  const body = (await req.json().catch(() => ({}))) as { current?: string; next?: string };
  if (!body.current || !body.next) {
    return Response.json({ error: "missing_fields" }, { status: 400 });
  }
  if (body.next.length < 8) {
    return Response.json({ error: "too_short" }, { status: 400 });
  }

  const row = db.prepare("SELECT password_hash FROM users WHERE id = ?").get(user.id) as
    | { password_hash: string }
    | undefined;
  if (!row || !verifyPassword(body.current, row.password_hash)) {
    return Response.json({ error: "wrong_current" }, { status: 401 });
  }

  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(body.next), user.id);

  // Revoke all other sessions for this user; keep the current one alive.
  const currentToken = req.headers
    .get("cookie")
    ?.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([a-f0-9]+)`))?.[1];
  db.prepare("DELETE FROM sessions WHERE user_id = ? AND token != ?").run(user.id, currentToken ?? "");

  return Response.json({ ok: true });
}
