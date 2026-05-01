import { NextRequest } from "next/server";
import { db } from "@/db";
import { messages as messagesTable, sessions, sessionRepos, sessionRepoFiles } from "@/db/schema";
import { parseAgentTags, cleanMessage, estimateTokens, generateId } from "@/lib/utils";
import {
  GROK_URL, GEMINI_URL,
  GROK_DEFAULT_PROMPT, GEMINI_DEFAULT_PROMPT,
  buildSystemPrompt, buildRepoPrompt,
} from "@/lib/agents";
import { eq, asc, and } from "drizzle-orm";
import type { RepoContext } from "@/types";

export const runtime = "nodejs";
export const maxDuration = 300;

// Models per mode
const GROK_FAST    = "grok-3-fast";
const GROK_REASON  = "grok-4-0709";          // deep reasoning
const GEMINI_FAST  = "gemini-2.0-flash";
const GEMINI_REASON = "gemini-2.5-pro";      // deep reasoning

const GOD_MODE_TOKEN_LIMIT = 1_800_000;

// ── SSE helpers ──────────────────────────────────────────────────────────────

function sseEvent(data: object): string {
  return `data: ${JSON.stringify(data)}\n\n`;
}

// ── Inherited context ─────────────────────────────────────────────────────────

function buildInheritedBlock(title: string, repoBlock: string, historyBlock: string) {
  const sep = "=".repeat(60);
  return `\n\n${sep}\n=== CONTEXTO HEREDADO DE: "${title}" ===\n${sep}\n\n${repoBlock}${historyBlock}${sep}\n=== FIN CONTEXTO HEREDADO ===\n${sep}\n\n`;
}

// ── Main handler ──────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const { sessionId, rawInput, activeRolePrompt, reasoningMode } = await req.json();

  const tags = parseAgentTags(rawInput);
  const cleanInput = cleanMessage(rawInput);
  const now = Date.now();

  // Save user message
  const userMsgId = generateId();
  const userMsg = {
    id: userMsgId, sessionId,
    role: "user" as const,
    content: rawInput, agent: null,
    timestamp: now, tokenCount: estimateTokens(rawInput),
  };
  db.insert(messagesTable).values(userMsg).run();
  db.update(sessions).set({ updatedAt: now }).where(eq(sessions.id, sessionId)).run();

  // Load session + active repos, filtered to only active files
  const currentSession = db.select().from(sessions).where(eq(sessions.id, sessionId)).get();
  const repoRows = db.select().from(sessionRepos)
    .where(eq(sessionRepos.sessionId, sessionId))
    .orderBy(asc(sessionRepos.createdAt)).all()
    .filter((r) => r.activeInContext);

  // For each active repo, build context using only selected files
  const activeRepos: { repoName: string; repoContext: string }[] = [];
  for (const repo of repoRows) {
    const activeFiles = db.select({ filePath: sessionRepoFiles.filePath })
      .from(sessionRepoFiles)
      .where(and(eq(sessionRepoFiles.repoId, repo.id), eq(sessionRepoFiles.activeInContext, true)))
      .all()
      .map((f) => f.filePath);

    if (activeFiles.length === 0) continue;

    // Reconstruct context with only selected files
    const fullCtx: RepoContext = JSON.parse(repo.repoContext);
    const selectedFiles = fullCtx.files.filter((f) => activeFiles.includes(f.path));
    const filteredCtx: RepoContext = {
      repoName: fullCtx.repoName,
      files: selectedFiles,
      totalFiles: selectedFiles.length,
      totalSize: selectedFiles.reduce((s, f) => s + f.size, 0),
    };
    activeRepos.push({ repoName: repo.repoName, repoContext: JSON.stringify(filteredCtx) });
  }

  // Chat history
  const history = db.select().from(messagesTable)
    .where(eq(messagesTable.sessionId, sessionId))
    .orderBy(asc(messagesTable.timestamp)).all();
  const llmHistory = history.map((m) => ({ role: m.role, content: m.content }));

  // God mode — inherited context
  let inheritedBlock: string | null = null;
  let godModeActive = false;
  let totalEstimatedTokens = estimateTokens(rawInput)
    + llmHistory.reduce((s, m) => s + estimateTokens(m.content), 0)
    + activeRepos.reduce((s, r) => s + estimateTokens(r.repoContext), 0);

  if (currentSession?.parentSessionId) {
    const parent = db.select().from(sessions).where(eq(sessions.id, currentSession.parentSessionId)).get();
    if (parent) {
      let repoBlock = "", historyBlock = "";
      if (currentSession.inheritRepos) {
        const pRepos = db.select().from(sessionRepos)
          .where(eq(sessionRepos.sessionId, parent.id))
          .orderBy(asc(sessionRepos.createdAt)).all();
        for (const r of pRepos) repoBlock += buildRepoPrompt(r.repoContext, r.repoName);
        if (!pRepos.length && parent.repoContext) {
          try { repoBlock += buildRepoPrompt(parent.repoContext); } catch {}
        }
      }
      if (currentSession.inheritHistory) {
        const pMsgs = db.select().from(messagesTable)
          .where(eq(messagesTable.sessionId, parent.id))
          .orderBy(asc(messagesTable.timestamp)).all();
        if (pMsgs.length) {
          historyBlock = `\n### Historial de "${parent.title}":\n\n`;
          for (const m of pMsgs) {
            const who = m.role === "user" ? "👤" : `🤖 ${m.agent?.toUpperCase() || "IA"}`;
            historyBlock += `**${who}**: ${m.content}\n\n---\n\n`;
          }
        }
      }
      if (repoBlock || historyBlock) {
        inheritedBlock = buildInheritedBlock(parent.title, repoBlock, historyBlock);
        godModeActive = true;
        totalEstimatedTokens += estimateTokens(inheritedBlock);
      }
    }
  }

  const rolesMap: Record<string, string> = {};
  if (activeRolePrompt) { rolesMap.grok = activeRolePrompt; rolesMap.gemini = activeRolePrompt; }

  const chatMessages = [...llmHistory, { role: "user", content: cleanInput }];

  // ── True SSE response ─────────────────────────────────────────────────────

  const responseStream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();

      const send = (data: object) => {
        try { controller.enqueue(enc.encode(sseEvent(data))); } catch {}
      };

      // Keep-alive ping every 20s — prevents Nginx/proxy idle timeout
      const ping = setInterval(() => {
        try { controller.enqueue(enc.encode(`: ping\n\n`)); } catch {}
      }, 20_000);

      const close = () => {
        clearInterval(ping);
        try { controller.close(); } catch {}
      };

      // Initial events
      send({ type: "user", message: { ...userMsg } });
      send({
        type: "meta",
        godMode: godModeActive,
        estimatedTokens: totalEstimatedTokens,
        overLimit: totalEstimatedTokens > GOD_MODE_TOKEN_LIMIT,
        activeRepos: activeRepos.length,
        reasoningMode: !!reasoningMode,
      });
      if (totalEstimatedTokens > GOD_MODE_TOKEN_LIMIT) {
        send({ type: "warning", message: `⚠️ Contexto ~${(totalEstimatedTokens / 1e6).toFixed(2)}M tokens. Puede exceder límites de API.` });
      }

      // Launch agents
      const tasks: Promise<void>[] = [];
      if (tags.includes("grok") || tags.includes("todos")) {
        const base = rolesMap.grok || GROK_DEFAULT_PROMPT;
        const model = reasoningMode ? GROK_REASON : (process.env.GROK_MODEL || GROK_FAST);
        // #region agent log
        console.error('[DEBUG-406477] grok model resolution', JSON.stringify({envGROK_MODEL:process.env.GROK_MODEL,GROK_FAST,reasoningMode,finalModel:model}));
        // #endregion
        tasks.push(runAgent("grok", model, buildSystemPrompt(base, activeRepos, inheritedBlock), chatMessages, sessionId, send));
      }
      if (tags.includes("gemini") || tags.includes("todos")) {
        const base = rolesMap.gemini || GEMINI_DEFAULT_PROMPT;
        const model = reasoningMode ? GEMINI_REASON : (process.env.GEMINI_MODEL || GEMINI_FAST);
        tasks.push(runAgent("gemini", model, buildSystemPrompt(base, activeRepos, inheritedBlock), chatMessages, sessionId, send));
      }

      await Promise.allSettled(tasks);
      send({ type: "end" });
      close();
    },
  });

  return new Response(responseStream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",        // disable Nginx proxy buffering
    },
  });
}

// ── Agent runner ──────────────────────────────────────────────────────────────

async function runAgent(
  agent: string,
  model: string,
  systemPrompt: string,
  chatMessages: { role: string; content: string }[],
  sessionId: string,
  send: (data: object) => void
) {
  let fullContent = "";
  const controller = new AbortController();
  // Timeout: 8 min for reasoning models, 2 min for fast
  const isReasoning = model.includes("4-0709") || model.includes("2.5-pro");
  const timeoutMs = isReasoning ? 8 * 60 * 1000 : 2 * 60 * 1000;
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    if (agent === "grok") {
      // #region agent log
      console.error('[DEBUG-406477] grok API call', JSON.stringify({modelSentToAPI:model}));
      // #endregion
      const res = await fetch(GROK_URL, {
        method: "POST",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${process.env.GROK_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [{ role: "system", content: systemPrompt }, ...chatMessages],
          temperature: isReasoning ? 1 : 0.7,
          max_tokens: isReasoning ? 16000 : 8192,
          stream: true,
        }),
      });
      if (!res.ok) throw new Error(`Grok ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
      fullContent = await readSSE(res, (p) => p.choices?.[0]?.delta?.content || null, agent, send);
    } else {
      const url = `${GEMINI_URL}/${model}:streamGenerateContent?key=${process.env.GEMINI_API_KEY}&alt=sse`;
      const contents = chatMessages.map((m) => ({
        role: m.role === "user" ? "user" : "model",
        parts: [{ text: m.content }],
      }));
      const res = await fetch(url, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: systemPrompt }] }, ...contents],
          generationConfig: {
            temperature: isReasoning ? 1 : 0.7,
            maxOutputTokens: isReasoning ? 16000 : 8192,
          },
        }),
      });
      if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
      fullContent = await readSSE(res, (p) => p.candidates?.[0]?.content?.parts?.[0]?.text || null, agent, send);
    }
  } catch (err: any) {
    const msg = controller.signal.aborted
      ? `⏱ Timeout (${isReasoning ? "8" : "2"} min). Intenta con menos repos en contexto.`
      : `❌ Error (${agent}): ${err.message}`;
    if (!fullContent) { fullContent = msg; send({ type: "delta", agent, content: msg }); }
  } finally {
    clearTimeout(timeout);
  }

  // Persist to DB
  const msgId = generateId();
  const ts = Date.now();
  db.insert(messagesTable).values({
    id: msgId, sessionId, role: "assistant",
    content: fullContent, agent, timestamp: ts,
    tokenCount: estimateTokens(fullContent),
  }).run();

  send({ type: "done", agent, message: { id: msgId, sessionId, role: "assistant", content: fullContent, agent, timestamp: ts, tokenCount: estimateTokens(fullContent) } });
}

// ── SSE reader ────────────────────────────────────────────────────────────────

async function readSSE(
  response: Response,
  extract: (parsed: any) => string | null,
  agent: string,
  send: (data: object) => void
): Promise<string> {
  let full = "";
  const reader = response.body!.getReader();
  const dec = new TextDecoder();
  let buf = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    for (const line of lines) {
      const t = line.trim();
      if (!t.startsWith("data: ")) continue;
      const d = t.slice(6);
      if (d === "[DONE]") continue;
      try {
        const delta = extract(JSON.parse(d));
        if (delta) { full += delta; send({ type: "delta", agent, content: delta }); }
      } catch {}
    }
  }
  return full;
}
