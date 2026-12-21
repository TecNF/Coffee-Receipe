import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { hashPassword } from "@/lib/password";

/**
 * SQLite (better-sqlite3): users/sessions, per-user channel follows, and a
 * historical `streams` log that every schedule poll upserts into — that
 * table is what powers the Analysis tab.
 */

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin','member')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL DEFAULT (datetime('now','+30 days'))
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS channels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('youtube','twitch')),
  channel_id TEXT NOT NULL,
  handle TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  url TEXT NOT NULL DEFAULT '',
  avatar TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, platform, channel_id)
);

-- Historical observations: one row per stream/segment seen in a poll.
CREATE TABLE IF NOT EXISTS streams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  platform TEXT NOT NULL,
  channel_key TEXT NOT NULL,
  ext_id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('live','upcoming')),
  start_time TEXT NOT NULL,
  end_time TEXT,
  viewers INTEGER,
  thumbnail TEXT,
  first_seen TEXT NOT NULL DEFAULT (datetime('now')),
  last_seen TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (platform, channel_key, ext_id)
);
CREATE INDEX IF NOT EXISTS idx_streams_start ON streams(start_time);
CREATE INDEX IF NOT EXISTS idx_streams_channel ON streams(platform, channel_key);
`;

function create(): Database.Database {
  const dir = path.join(process.cwd(), "data");
  fs.mkdirSync(dir, { recursive: true });
  const sqlite = new Database(path.join(dir, "app.db"));
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.exec(SCHEMA);

  const admin = sqlite.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
  if (!admin) {
    sqlite
      .prepare("INSERT INTO users (username, password_hash, role) VALUES (?, ?, 'admin')")
      .run("admin", hashPassword(process.env.ADMIN_PASSWORD ?? "admin123"));
  }
  return sqlite;
}

const g = globalThis as unknown as { __vtDb?: Database.Database };
export const db: Database.Database = g.__vtDb ?? (g.__vtDb = create());
