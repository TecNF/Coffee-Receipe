import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { hashPassword } from "@/lib/password";

/**
 * SQLite (better-sqlite3) — the app's single source of truth.
 * Synchronous API is ideal for route handlers, and WAL mode keeps
 * reads fast while writes happen. One connection per process,
 * stashed on globalThis so Fast Refresh / dev workers reuse it.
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

CREATE TABLE IF NOT EXISTS recipes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  dose_g REAL NOT NULL,
  ratio REAL NOT NULL,
  temp_c REAL NOT NULL,
  grind TEXT NOT NULL DEFAULT '',
  bean_id INTEGER,
  pours_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_recipes_user ON recipes(user_id);

CREATE TABLE IF NOT EXISTS beans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  origin TEXT,
  roast_level TEXT,
  roast_date TEXT,
  notes TEXT,
  finished INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_beans_user ON beans(user_id);

CREATE TABLE IF NOT EXISTS brews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipe_id INTEGER,
  recipe_snapshot_json TEXT NOT NULL,
  bean_id INTEGER,
  bean_name TEXT,
  started_at INTEGER NOT NULL,
  duration_sec INTEGER NOT NULL,
  rating INTEGER,
  taste_tags_json TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_brews_user ON brews(user_id);
CREATE INDEX IF NOT EXISTS idx_brews_started ON brews(user_id, started_at);
`;

function create(): Database.Database {
  const dir = path.join(process.cwd(), "data");
  fs.mkdirSync(dir, { recursive: true });
  const sqlite = new Database(path.join(dir, "app.db"));
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.exec(SCHEMA);

  // Seed the admin account once. Override the default with ADMIN_PASSWORD.
  const admin = sqlite.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
  if (!admin) {
    sqlite
      .prepare("INSERT INTO users (username, password_hash, role) VALUES (?, ?, 'admin')")
      .run("admin", hashPassword(process.env.ADMIN_PASSWORD ?? "admin123"));
  }
  return sqlite;
}

const g = globalThis as unknown as { __coffeeDb?: Database.Database };
export const db: Database.Database = g.__coffeeDb ?? (g.__coffeeDb = create());
