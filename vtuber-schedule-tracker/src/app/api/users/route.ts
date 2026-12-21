import { forbidden, unauthorized, userFromRequest } from "@/lib/auth";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import type { SessionUser } from "@/lib/types";

/** Admin-only: list all users. */
export async function GET(req: Request): Promise<Response> {
  const user = userFromRequest(req);
  if (!user) return unauthorized();
  if (user.role !== "admin") return forbidden();

  const rows = db
    .prepare(
      `SELECT u.id, u.username, u.role, u.created_at,
              (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id AND s.expires_at > datetime('now')) AS sessions
       FROM users u ORDER BY u.id`
    )
    .all() as (SessionUser & { created_at: string; sessions: number })[];
  return Response.json(rows);
}

/** Admin-only: create a user. */
export async function POST(req: Request): Promise<Response> {
  const user = userFromRequest(req);
  if (!user) return unauthorized();
  if (user.role !== "admin") return forbidden();

  const body = (await req.json().catch(() => null)) as {
    username?: string;
    password?: string;
    role?: string;
  };
  if (!body?.username?.trim() || !body.password || body.password.length < 8) {
    return Response.json({ error: "invalid_user" }, { status: 400 });
  }
  if (body.role !== "admin" && body.role !== "member") {
    return Response.json({ error: "invalid_role" }, { status: 400 });
  }

  try {
    const result = db
      .prepare("INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)")
      .run(body.username.trim(), hashPassword(body.password), body.role);
    return Response.json(
      { id: Number(result.lastInsertRowid), username: body.username.trim(), role: body.role },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof Error && err.message.includes("UNIQUE")) {
      return Response.json({ error: "username_taken" }, { status: 409 });
    }
    throw err;
  }
}
