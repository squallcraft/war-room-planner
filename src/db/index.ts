import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import path from "path";
import { scryptSync, randomBytes } from "crypto";

const DB_PATH = path.join(process.cwd(), "planner.db");

const sqlite = new Database(DB_PATH);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

export const db = drizzle(sqlite, { schema });

sqlite.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    name TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL DEFAULT 'Nueva sesión',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    agent TEXT,
    timestamp INTEGER NOT NULL,
    token_count INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS roles (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    system_prompt TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS session_repos (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    repo_name TEXT NOT NULL,
    repo_context TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    active_in_context INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS session_repo_files (
    id TEXT PRIMARY KEY,
    repo_id TEXT NOT NULL REFERENCES session_repos(id) ON DELETE CASCADE,
    file_path TEXT NOT NULL,
    active_in_context INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK(type IN ('pin','freetext','highlight')),
    content TEXT NOT NULL,
    source_message_id TEXT,
    color TEXT DEFAULT 'yellow',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
`);

const tableInfo = sqlite.prepare("PRAGMA table_info(sessions)").all() as { name: string }[];
const cols = new Set(tableInfo.map((c) => c.name));

if (!cols.has("repo_context"))
  sqlite.exec("ALTER TABLE sessions ADD COLUMN repo_context TEXT");
if (!cols.has("repo_path"))
  sqlite.exec("ALTER TABLE sessions ADD COLUMN repo_path TEXT");
if (!cols.has("repo_summary"))
  sqlite.exec("ALTER TABLE sessions ADD COLUMN repo_summary TEXT");
if (!cols.has("ignored_paths"))
  sqlite.exec("ALTER TABLE sessions ADD COLUMN ignored_paths TEXT");
if (!cols.has("parent_session_id"))
  sqlite.exec("ALTER TABLE sessions ADD COLUMN parent_session_id TEXT");
if (!cols.has("inherit_repos"))
  sqlite.exec("ALTER TABLE sessions ADD COLUMN inherit_repos INTEGER DEFAULT 1");
if (!cols.has("inherit_history"))
  sqlite.exec("ALTER TABLE sessions ADD COLUMN inherit_history INTEGER DEFAULT 1");

// Migrate session_repos table
const repoColInfo = sqlite.prepare("PRAGMA table_info(session_repos)").all() as { name: string }[];
const repoCols = new Set(repoColInfo.map((c) => c.name));
if (repoCols.size > 0 && !repoCols.has("active_in_context"))
  sqlite.exec("ALTER TABLE session_repos ADD COLUMN active_in_context INTEGER NOT NULL DEFAULT 0");

// Seed default user if none exists
const userCount = sqlite.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number };
if (userCount.count === 0) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync("oscar123", salt, 64).toString("hex");
  const hashedPw = `${salt}:${hash}`;
  const id = crypto.randomUUID();
  sqlite.prepare(
    "INSERT INTO users (id, email, password, name, created_at) VALUES (?, ?, ?, ?, ?)"
  ).run(id, "o.guzman@grupoenix.com", hashedPw, "Oscar Guzmán", Date.now());
}
