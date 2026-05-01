import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  title: text("title").notNull().default("Nueva sesión"),
  createdAt: integer("created_at", { mode: "number" }).notNull(),
  updatedAt: integer("updated_at", { mode: "number" }).notNull(),
  repoContext: text("repo_context"),
  repoPath: text("repo_path"),
  repoSummary: text("repo_summary"),
  ignoredPaths: text("ignored_paths"),
  parentSessionId: text("parent_session_id"),
  inheritRepos: integer("inherit_repos", { mode: "boolean" }).default(true),
  inheritHistory: integer("inherit_history", { mode: "boolean" }).default(true),
});

export const sessionRepos = sqliteTable("session_repos", {
  id: text("id").primaryKey(),
  sessionId: text("session_id")
    .notNull()
    .references(() => sessions.id, { onDelete: "cascade" }),
  repoName: text("repo_name").notNull(),
  repoContext: text("repo_context").notNull(),
  summary: text("summary").notNull().default(""),
  activeInContext: integer("active_in_context", { mode: "boolean" }).default(false),
  createdAt: integer("created_at", { mode: "number" }).notNull(),
});

// Individual file selection per repo
export const sessionRepoFiles = sqliteTable("session_repo_files", {
  id: text("id").primaryKey(),
  repoId: text("repo_id")
    .notNull()
    .references(() => sessionRepos.id, { onDelete: "cascade" }),
  filePath: text("file_path").notNull(),
  activeInContext: integer("active_in_context", { mode: "boolean" }).notNull().default(true),
});

export const messages = sqliteTable("messages", {
  id: text("id").primaryKey(),
  sessionId: text("session_id")
    .notNull()
    .references(() => sessions.id, { onDelete: "cascade" }),
  role: text("role", { enum: ["user", "assistant"] }).notNull(),
  content: text("content").notNull(),
  agent: text("agent"),
  timestamp: integer("timestamp", { mode: "number" }).notNull(),
  tokenCount: integer("token_count").notNull().default(0),
});

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  name: text("name"),
  createdAt: integer("created_at", { mode: "number" }).notNull(),
});

export const roles = sqliteTable("roles", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  systemPrompt: text("system_prompt").notNull(),
  createdAt: integer("created_at", { mode: "number" }).notNull(),
});

// Notes: pins, freetext and highlights
export const notes = sqliteTable("notes", {
  id: text("id").primaryKey(),
  sessionId: text("session_id")
    .notNull()
    .references(() => sessions.id, { onDelete: "cascade" }),
  type: text("type", { enum: ["pin", "freetext", "highlight"] }).notNull(),
  content: text("content").notNull(),
  sourceMessageId: text("source_message_id"),
  color: text("color").default("yellow"),
  createdAt: integer("created_at", { mode: "number" }).notNull(),
  updatedAt: integer("updated_at", { mode: "number" }).notNull(),
});
