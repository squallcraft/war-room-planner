"use server";

import { db } from "@/db";
import { messages, sessions } from "@/db/schema";
import { routeAgentRequest } from "@/lib/agents";
import { parseAgentTags, cleanMessage, estimateTokens, generateId, buildSlidingWindow } from "@/lib/utils";
import type { ChatMessage } from "@/types";
import { eq, asc } from "drizzle-orm";

export async function sendMessage(
  sessionId: string,
  rawInput: string,
  activeRolePrompt?: string
): Promise<{ userMessage: ChatMessage; responses: (ChatMessage & { agent: string })[] }> {
  const tags = parseAgentTags(rawInput);
  const cleanInput = cleanMessage(rawInput);
  const now = Date.now();

  const userMsg: typeof messages.$inferInsert = {
    id: generateId(),
    sessionId,
    role: "user",
    content: rawInput,
    agent: null,
    timestamp: now,
    tokenCount: estimateTokens(rawInput),
  };

  db.insert(messages).values(userMsg).run();
  db.update(sessions).set({ updatedAt: now }).where(eq(sessions.id, sessionId)).run();

  const history = db
    .select()
    .from(messages)
    .where(eq(messages.sessionId, sessionId))
    .orderBy(asc(messages.timestamp))
    .all();

  const llmHistory = buildSlidingWindow(
    history.map((m) => ({ role: m.role, content: m.content }))
  );

  const rolesMap: Record<string, string> = {};
  if (activeRolePrompt) {
    rolesMap.grok = activeRolePrompt;
    rolesMap.gemini = activeRolePrompt;
  }

  const session = db
    .select({
      repoContext: sessions.repoContext,
      ignoredPaths: sessions.ignoredPaths,
    })
    .from(sessions)
    .where(eq(sessions.id, sessionId))
    .get();

  const ignored: string[] = session?.ignoredPaths
    ? JSON.parse(session.ignoredPaths)
    : [];

  const agentResponses = await routeAgentRequest(
    cleanInput,
    llmHistory,
    tags,
    rolesMap
  );

  const savedResponses: (ChatMessage & { agent: string })[] = [];

  for (const resp of agentResponses) {
    const tokenCount = estimateTokens(resp.content);
    const responseMsg: typeof messages.$inferInsert = {
      id: generateId(),
      sessionId,
      role: "assistant",
      content: resp.content,
      agent: resp.agent,
      timestamp: Date.now(),
      tokenCount,
    };

    db.insert(messages).values(responseMsg).run();

    savedResponses.push({
      id: responseMsg.id!,
      sessionId,
      role: "assistant",
      content: resp.content,
      agent: resp.agent,
      timestamp: responseMsg.timestamp!,
      tokenCount,
    });
  }

  return {
    userMessage: {
      id: userMsg.id!,
      sessionId,
      role: "user",
      content: rawInput,
      agent: null,
      timestamp: now,
      tokenCount: userMsg.tokenCount!,
    },
    responses: savedResponses,
  };
}

export async function createSession(
  title?: string,
  parentSessionId?: string | null,
  inheritRepos?: boolean,
  inheritHistory?: boolean
) {
  const now = Date.now();
  const id = generateId();
  db.insert(sessions)
    .values({
      id,
      title: title || "Nueva sesión",
      createdAt: now,
      updatedAt: now,
      parentSessionId: parentSessionId || null,
      inheritRepos: inheritRepos !== false,
      inheritHistory: inheritHistory !== false,
    })
    .run();
  return {
    id,
    title: title || "Nueva sesión",
    createdAt: now,
    updatedAt: now,
    repoPath: null,
    repoSummary: null,
    parentSessionId: parentSessionId || null,
    inheritRepos: inheritRepos !== false,
    inheritHistory: inheritHistory !== false,
  };
}

export async function getSessions() {
  return db.select().from(sessions).orderBy(asc(sessions.updatedAt)).all().reverse();
}

export async function getSessionMessages(sessionId: string) {
  return db
    .select()
    .from(messages)
    .where(eq(messages.sessionId, sessionId))
    .orderBy(asc(messages.timestamp))
    .all();
}

export async function deleteSession(sessionId: string) {
  db.delete(messages).where(eq(messages.sessionId, sessionId)).run();
  db.delete(sessions).where(eq(sessions.id, sessionId)).run();
}

export async function updateSessionTitle(sessionId: string, title: string) {
  db.update(sessions).set({ title, updatedAt: Date.now() }).where(eq(sessions.id, sessionId)).run();
}
