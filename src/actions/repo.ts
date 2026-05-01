"use server";

import { db } from "@/db";
import { sessions, sessionRepos, sessionRepoFiles } from "@/db/schema";
import { eq, asc, and } from "drizzle-orm";
import { callGrok } from "@/lib/agents";
import { generateId } from "@/lib/utils";
import type { RepoContext } from "@/types";

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function addRepoToSession(
  sessionId: string,
  repoName: string,
  files: { path: string; content: string; size: number }[]
) {
  const totalFiles = files.length;
  const totalSize = files.reduce((sum, f) => sum + f.size, 0);
  const summary = `${totalFiles} archivos • ${formatSize(totalSize)}`;
  const context = JSON.stringify({
    repoName,
    files,
    totalFiles,
    totalSize,
  } satisfies RepoContext);

  const id = generateId();
  const now = Date.now();

  db.insert(sessionRepos)
    .values({ id, sessionId, repoName, repoContext: context, summary, createdAt: now })
    .run();

  // Seed file selection table — all active by default
  for (const f of files) {
    db.insert(sessionRepoFiles).values({
      id: generateId(),
      repoId: id,
      filePath: f.path,
      activeInContext: true,
    }).run();
  }

  db.update(sessions).set({ updatedAt: now }).where(eq(sessions.id, sessionId)).run();

  return { id, repoName, summary, filePaths: files.map((f) => f.path) };
}

export async function getSessionRepos(sessionId: string) {
  return db
    .select({
      id: sessionRepos.id,
      repoName: sessionRepos.repoName,
      summary: sessionRepos.summary,
      activeInContext: sessionRepos.activeInContext,
      createdAt: sessionRepos.createdAt,
    })
    .from(sessionRepos)
    .where(eq(sessionRepos.sessionId, sessionId))
    .orderBy(asc(sessionRepos.createdAt))
    .all();
}

export async function getSessionReposFull(sessionId: string) {
  return db
    .select()
    .from(sessionRepos)
    .where(eq(sessionRepos.sessionId, sessionId))
    .orderBy(asc(sessionRepos.createdAt))
    .all();
}

export async function removeRepoFromSession(repoId: string) {
  db.delete(sessionRepos).where(eq(sessionRepos.id, repoId)).run();
}

export async function toggleRepoContext(repoId: string, active: boolean) {
  db.update(sessionRepos)
    .set({ activeInContext: active })
    .where(eq(sessionRepos.id, repoId))
    .run();
  return { repoId, active };
}

// ── Per-file selection ────────────────────────────────────────────────────────

export async function getRepoFileSelection(repoId: string) {
  return db
    .select({ filePath: sessionRepoFiles.filePath, active: sessionRepoFiles.activeInContext })
    .from(sessionRepoFiles)
    .where(eq(sessionRepoFiles.repoId, repoId))
    .orderBy(asc(sessionRepoFiles.filePath))
    .all();
}

export async function toggleRepoFile(repoId: string, filePath: string, active: boolean) {
  db.update(sessionRepoFiles)
    .set({ activeInContext: active })
    .where(and(eq(sessionRepoFiles.repoId, repoId), eq(sessionRepoFiles.filePath, filePath)))
    .run();
}

export async function setAllRepoFiles(repoId: string, active: boolean) {
  db.update(sessionRepoFiles)
    .set({ activeInContext: active })
    .where(eq(sessionRepoFiles.repoId, repoId))
    .run();
}

export async function getRepoFilePaths(sessionId: string): Promise<string[]> {
  const repos = await getSessionReposFull(sessionId);
  const allPaths: string[] = [];
  for (const repo of repos) {
    const ctx: RepoContext = JSON.parse(repo.repoContext);
    allPaths.push(...ctx.files.map((f) => `[${repo.repoName}] ${f.path}`));
  }
  return allPaths;
}

export async function generateRepoSummary(sessionId: string, repoId: string) {
  const repo = db
    .select()
    .from(sessionRepos)
    .where(eq(sessionRepos.id, repoId))
    .get();

  if (!repo) return null;

  const ctx: RepoContext = JSON.parse(repo.repoContext);

  let prompt = `Analiza el repositorio "${ctx.repoName}" y genera un resumen técnico conciso en español.\n`;
  prompt += `Incluye: propósito, stack tecnológico, arquitectura, componentes principales.\n\n`;
  prompt += `Estructura (${ctx.files.length} archivos):\n`;
  for (const f of ctx.files) prompt += `- ${f.path}\n`;

  const KEY_PATTERNS = ["package.json", "tsconfig.json", "README.md", ".env.example", "drizzle.config", "next.config"];
  const keyFiles = ctx.files.filter((f) => KEY_PATTERNS.some((p) => f.path.includes(p)));
  for (const f of keyFiles) {
    prompt += `\n### ${f.path}\n\`\`\`\n${f.content}\n\`\`\`\n`;
  }

  const result = await callGrok(
    [{ role: "user", content: prompt }],
    "Eres un analista de código experto. Genera resúmenes técnicos concisos y útiles.",
    0.3
  );

  db.update(sessionRepos)
    .set({ summary: result.content })
    .where(eq(sessionRepos.id, repoId))
    .run();

  return result.content;
}

// ── Legacy compat: keep these for existing sessions with old repo_context ──

export async function saveRepoContext(
  sessionId: string,
  repoName: string,
  files: { path: string; content: string; size: number }[]
) {
  return addRepoToSession(sessionId, repoName, files);
}

export async function clearRepoContext(sessionId: string) {
  db.delete(sessionRepos).where(eq(sessionRepos.sessionId, sessionId)).run();
  db.update(sessions)
    .set({ repoContext: null, repoPath: null, repoSummary: null, ignoredPaths: null, updatedAt: Date.now() })
    .where(eq(sessions.id, sessionId))
    .run();
}

export async function updateIgnoredPaths(sessionId: string, ignoredPaths: string[]) {
  db.update(sessions)
    .set({ ignoredPaths: JSON.stringify(ignoredPaths), updatedAt: Date.now() })
    .where(eq(sessions.id, sessionId))
    .run();
  return { summary: "" };
}
