import crypto from "crypto";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import type { SessionUser } from "@/lib/types";

export const SESSION_COOKIE = "sid";

/** Look up a session token → user, pruning expired rows on the way. */
export function getUserByToken(token: string | undefined): SessionUser | null {
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.id, u.username, u.role
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.expires_at > datetime('now')`
    )
    .get(token) as SessionUser | undefined;
  return row ?? null;
}

/** Verify credentials and create a session; returns the user or null. */
export function login(username: string, password: string): { user: SessionUser; token: string } | null {
  const row = db
    .prepare("SELECT id, username, role, password_hash FROM users WHERE username = ?")
    .get(username.trim()) as
    | (SessionUser & { password_hash: string })
    | undefined;
  if (!row || !verifyPassword(password, row.password_hash)) return null;

  const token = crypto.randomBytes(32).toString("hex");
  db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, datetime('now', '+30 days'))").run(
    token,
    row.id
  );
  // Opportunistic cleanup of this user's expired sessions.
  db.prepare("DELETE FROM sessions WHERE user_id = ? AND expires_at <= datetime('now')").run(row.id);
  return { user: { id: row.id, username: row.username, role: row.role }, token };
}

export function logout(token: string | undefined): void {
  if (token) db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

/** Read the session cookie from a Request (route handlers). */
export function userFromRequest(req: Request): SessionUser | null {
  const cookie = req.headers.get("cookie") ?? "";
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([a-f0-9]+)`));
  return getUserByToken(match?.[1]);
}

export function unauthorized(): Response {
  return Response.json({ error: "unauthorized" }, { status: 401 });
}

export function forbidden(): Response {
  return Response.json({ error: "forbidden" }, { status: 403 });
}
