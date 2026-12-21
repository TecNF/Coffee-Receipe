import { unauthorized, userFromRequest } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Channel } from "@/lib/types";

interface ChannelRow {
  id: number;
  user_id: number;
  platform: string;
  channel_id: string;
  handle: string;
  name: string;
  url: string;
  avatar: string | null;
}

function rowToChannel(r: ChannelRow): Channel {
  return {
    rowId: r.id,
    userId: r.user_id,
    id: r.channel_id,
    platform: r.platform as Channel["platform"],
    handle: r.handle,
    name: r.name,
    url: r.url,
    avatar: r.avatar ?? undefined,
  };
}

export async function GET(req: Request): Promise<Response> {
  const user = userFromRequest(req);
  if (!user) return unauthorized();
  const rows = db
    .prepare("SELECT * FROM channels WHERE user_id = ? ORDER BY id")
    .all(user.id) as ChannelRow[];
  return Response.json(rows.map(rowToChannel));
}

/** Add one channel (or migrate a batch from the old localStorage list). */
export async function POST(req: Request): Promise<Response> {
  const user = userFromRequest(req);
  if (!user) return unauthorized();

  const body = (await req.json().catch(() => null)) as { channels?: Channel[] } | Channel;
  const list = Array.isArray(body) ? body : Array.isArray((body as { channels?: Channel[] })?.channels)
    ? (body as { channels: Channel[] }).channels
    : [body as Channel];

  const insert = db.prepare(
    `INSERT OR IGNORE INTO channels (user_id, platform, channel_id, handle, name, url, avatar)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const inserted: Channel[] = [];
  for (const ch of list) {
    if (!ch?.id || !ch.platform || !ch.name) continue;
    const result = insert.run(
      user.id,
      ch.platform,
      String(ch.id),
      ch.handle ?? "",
      ch.name,
      ch.url ?? "",
      ch.avatar ?? null
    );
    if (result.changes > 0) inserted.push(ch);
  }
  return Response.json({ added: inserted.length }, { status: 201 });
}

/** Clear all follows for the current user (used by tests/tools). */
export async function DELETE(req: Request): Promise<Response> {
  const user = userFromRequest(req);
  if (!user) return unauthorized();
  db.prepare("DELETE FROM channels WHERE user_id = ?").run(user.id);
  return Response.json({ ok: true });
}
