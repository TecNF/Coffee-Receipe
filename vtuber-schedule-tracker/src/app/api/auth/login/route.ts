import { isWeakPassword } from "@/lib/password";
import { login, SESSION_COOKIE } from "@/lib/auth";

const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export async function POST(req: Request): Promise<Response> {
  const body = (await req.json().catch(() => ({}))) as { username?: string; password?: string };
  if (!body.username || !body.password) {
    return Response.json({ error: "missing_credentials" }, { status: 400 });
  }

  const result = login(body.username, body.password);
  if (!result) {
    return Response.json({ error: "invalid_credentials" }, { status: 401 });
  }

  // Flag breached/trivial passwords so the UI can nudge a change.
  const weak = isWeakPassword(body.password, body.username);

  const res = Response.json({ user: result.user, weak });
  res.headers.append(
    "Set-Cookie",
    `${SESSION_COOKIE}=${result.token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE}`
  );
  return res;
}
