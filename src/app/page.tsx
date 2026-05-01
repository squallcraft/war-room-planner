"use client";

import { useState, useEffect, useCallback } from "react";
import { Menu, Download, StickyNote } from "lucide-react";
import { Sidebar } from "@/components/sidebar/sidebar";
import { ChatArea } from "@/components/chat/chat-area";
import { ChatInput } from "@/components/chat/chat-input";
import { GodModeBanner } from "@/components/chat/god-mode-banner";
import { AgentProgress } from "@/components/chat/agent-progress";
import { Notepad } from "@/components/notes/notepad";
import { NewSessionModal } from "@/components/sidebar/new-session-modal";
import {
  createSession,
  getSessions,
  getSessionMessages,
  deleteSession,
} from "@/actions/chat";
import { getRoles, createRole, deleteRole, seedDefaultRoles } from "@/actions/roles";
import { exportSession } from "@/actions/export";
import {
  saveRepoContext,
  clearRepoContext,
  getRepoFilePaths,
  updateIgnoredPaths,
  generateRepoSummary,
  addRepoToSession,
  getSessionRepos,
  removeRepoFromSession,
  toggleRepoContext,
  getRepoFileSelection,
} from "@/actions/repo";
import {
  getSessionNotes,
  pinMessage,
  unpinMessage,
  saveHighlight,
  saveFreeNote,
  type Note,
} from "@/actions/notes";
import { getTokenUsage } from "@/lib/utils";
import type { Session, AgentRole, TokenUsage } from "@/types";

interface UIMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  agent?: string | null;
  timestamp: number;
  isStreaming?: boolean;
}

const PREFS_KEY = "planner-prefs";

function loadPrefs(): Record<string, string | null> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(PREFS_KEY) || "{}");
  } catch {
    return {};
  }
}

function savePrefs(update: Record<string, string | null>) {
  try {
    const current = loadPrefs();
    localStorage.setItem(PREFS_KEY, JSON.stringify({ ...current, ...update }));
  } catch {}
}

export default function Home() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [roles, setRoles] = useState<AgentRole[]>([]);
  const [activeRoleId, setActiveRoleId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [tokenUsage, setTokenUsage] = useState<TokenUsage>({
    used: 0,
    limit: 128000,
    percentage: 0,
    status: "green",
  });

  const [repoFilePaths, setRepoFilePaths] = useState<string[]>([]);
  const [ignoredPaths, setIgnoredPaths] = useState<string[]>([]);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);
  const [sessionRepoList, setSessionRepoList] = useState<{ id: string; repoName: string; summary: string; activeInContext?: boolean | null; selectedFiles?: number; totalFiles?: number }[]>([]);
  const [activeAgents, setActiveAgents] = useState<("grok" | "gemini")[]>([]);
  const [isReasoningMode, setIsReasoningMode] = useState(false);

  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [initialized, setInitialized] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showNewSessionModal, setShowNewSessionModal] = useState(false);

  // Notes state
  const [notes, setNotes] = useState<Note[]>([]);
  const [notesOpen, setNotesOpen] = useState(false);
  const [pinnedIds, setPinnedIds] = useState<Set<string>>(new Set());

  // God mode state
  const [godModeActive, setGodModeActive] = useState(false);
  const [godModeParentTitle, setGodModeParentTitle] = useState("");
  const [godModeEstimatedTokens, setGodModeEstimatedTokens] = useState(0);

  useEffect(() => {
    loadInitialData();
  }, []);
  useEffect(() => {
    setTokenUsage(getTokenUsage(messages));
  }, [messages]);
  useEffect(() => {
    if (!initialized) return;
    savePrefs({ sessionId: activeSessionId, roleId: activeRoleId });
  }, [initialized, activeSessionId, activeRoleId]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [activeSessionId]);

  const loadInitialData = async () => {
    await seedDefaultRoles();
    const [loadedSessions, loadedRoles] = await Promise.all([
      getSessions(),
      getRoles(),
    ]);
    setSessions(loadedSessions);
    setRoles(loadedRoles);

    const prefs = loadPrefs();

    if (prefs.roleId && loadedRoles.some((r) => r.id === prefs.roleId)) {
      setActiveRoleId(prefs.roleId);
    }

    const targetSession = prefs.sessionId
      ? loadedSessions.find((s) => s.id === prefs.sessionId) ||
        loadedSessions[0]
      : loadedSessions[0];

    if (targetSession) {
      setActiveSessionId(targetSession.id);
      const msgs = await getSessionMessages(targetSession.id);
      setMessages(msgs);
      const repos = await getSessionRepos(targetSession.id);
      const enriched = await Promise.all(repos.map(async (repo) => {
        const files = await getRepoFileSelection(repo.id);
        return { ...repo, selectedFiles: files.filter((f) => f.active).length, totalFiles: files.length };
      }));
      setSessionRepoList(enriched);
      const paths = await getRepoFilePaths(targetSession.id);
      setRepoFilePaths(paths);
      setIgnoredPaths(
        targetSession.ignoredPaths ? JSON.parse(targetSession.ignoredPaths) : []
      );

      const sessionNotes = await getSessionNotes(targetSession.id);
      setNotes(sessionNotes);
      setPinnedIds(new Set(sessionNotes.filter((n) => n.type === "pin" && n.sourceMessageId).map((n) => n.sourceMessageId!)));
    }

    setInitialized(true);
  };

  const handleNewSession = useCallback(() => {
    setShowNewSessionModal(true);
  }, []);

  const enrichRepos = useCallback(async (repos: { id: string; repoName: string; summary: string; activeInContext?: boolean | null }[]) => {
    const enriched = await Promise.all(repos.map(async (repo) => {
      const files = await getRepoFileSelection(repo.id);
      return {
        ...repo,
        selectedFiles: files.filter((f) => f.active).length,
        totalFiles: files.length,
      };
    }));
    return enriched;
  }, []);

  const handleCreateSession = useCallback(
    async (
      title: string,
      parentSessionId: string | null,
      inheritRepos: boolean,
      inheritHistory: boolean
    ) => {
      setShowNewSessionModal(false);
      const session = await createSession(
        title || undefined,
        parentSessionId,
        inheritRepos,
        inheritHistory
      );
      setSessions((prev) => [session, ...prev]);
      setActiveSessionId(session.id);
      setMessages([]);
      setRepoFilePaths([]);
      setIgnoredPaths([]);
      setSessionRepoList([]);
      setNotes([]);
      setPinnedIds(new Set());
      setSelectionMode(false);
      setSelectedIds(new Set());

      if (parentSessionId && (inheritRepos || inheritHistory)) {
        const parent = sessions.find((s) => s.id === parentSessionId);
        if (parent) {
          setGodModeActive(true);
          setGodModeParentTitle(parent.title);
        }
      } else {
        setGodModeActive(false);
        setGodModeParentTitle("");
        setGodModeEstimatedTokens(0);
      }
    },
    [sessions]
  );

  const handleSelectSession = useCallback(
    async (id: string) => {
      setActiveSessionId(id);
      setSelectionMode(false);
      setSelectedIds(new Set());
      const msgs = await getSessionMessages(id);
      setMessages(msgs);

      const repos = await getSessionRepos(id);
      const enriched = await enrichRepos(repos);
      setSessionRepoList(enriched);
      const paths = await getRepoFilePaths(id);
      setRepoFilePaths(paths);

      const session = sessions.find((s) => s.id === id);
      setIgnoredPaths(
        session?.ignoredPaths ? JSON.parse(session.ignoredPaths) : []
      );

      const sessionNotes = await getSessionNotes(id);
      setNotes(sessionNotes);
      setPinnedIds(new Set(sessionNotes.filter((n) => n.type === "pin" && n.sourceMessageId).map((n) => n.sourceMessageId!)));

      if (session?.parentSessionId && (session.inheritRepos || session.inheritHistory)) {
        const parent = sessions.find((s) => s.id === session.parentSessionId);
        if (parent) {
          setGodModeActive(true);
          setGodModeParentTitle(parent.title);
        }
      } else {
        setGodModeActive(false);
        setGodModeParentTitle("");
        setGodModeEstimatedTokens(0);
      }
    },
    [sessions, enrichRepos]
  );

  const handleDeleteSession = useCallback(
    async (id: string) => {
      await deleteSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (activeSessionId === id) {
        setActiveSessionId(null);
        setMessages([]);
        setRepoFilePaths([]);
        setIgnoredPaths([]);
        setSessionRepoList([]);
        setNotes([]);
        setPinnedIds(new Set());
        setSelectionMode(false);
        setSelectedIds(new Set());
      }
    },
    [activeSessionId]
  );

  const handleSend = useCallback(
    async (rawInput: string, reasoningMode = false) => {
      let sessionId = activeSessionId;
      setIsReasoningMode(reasoningMode);

      if (!sessionId) {
        const session = await createSession(
          rawInput.slice(0, 50).replace(/^@\w+\s+/, "")
        );
        setSessions((prev) => [session, ...prev]);
        sessionId = session.id;
        setActiveSessionId(sessionId);
      }

      setIsLoading(true);
      const activeRole = roles.find((r) => r.id === activeRoleId);

      // Determine which agents will respond for progress display
      const tags = rawInput.toLowerCase().includes("@grok") ? ["grok"] :
        rawInput.toLowerCase().includes("@gemini") ? ["gemini"] : ["grok", "gemini"];
      setActiveAgents(tags as ("grok" | "gemini")[]);

      try {
        const res = await fetch("/api/chat/stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId,
            rawInput,
            activeRolePrompt: activeRole?.systemPrompt,
            reasoningMode,
          }),
        });

        if (!res.ok || !res.body) {
          throw new Error(`Stream error: ${res.status}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        const processEvent = (event: any) => {
          if (!event?.type) return;
          if (event.type === "user") {
            setMessages((prev) => [...prev, event.message]);
          } else if (event.type === "meta") {
            if (event.godMode) {
              const estimatedM = event.estimatedTokens / 1_000_000;
              setGodModeEstimatedTokens(event.estimatedTokens);
              setTokenUsage((prev) => ({
                ...prev,
                godMode: true,
                estimatedM,
                status: "god",
                used: event.estimatedTokens,
              }));
            }
          } else if (event.type === "delta") {
            setMessages((prev) => {
              const streamId = `streaming-${event.agent}`;
              const idx = prev.findIndex((m) => m.id === streamId);
              if (idx >= 0) {
                const updated = [...prev];
                updated[idx] = {
                  ...updated[idx],
                  content: updated[idx].content + event.content,
                };
                return updated;
              }
              return [
                ...prev,
                {
                  id: streamId,
                  role: "assistant" as const,
                  content: event.content,
                  agent: event.agent,
                  timestamp: Date.now(),
                  isStreaming: true,
                },
              ];
            });
          } else if (event.type === "done") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === `streaming-${event.agent}`
                  ? { ...event.message, isStreaming: false }
                  : m
              )
            );
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          // Parse SSE format: lines starting with "data: "
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            const trimmed = line.trim();
            // Skip SSE comments (keep-alive pings like ": ping")
            if (!trimmed || trimmed.startsWith(":")) continue;
            // Parse SSE data lines
            const data = trimmed.startsWith("data: ")
              ? trimmed.slice(6)
              : trimmed;
            try {
              processEvent(JSON.parse(data));
            } catch {}
          }
        }

        // Process any remaining buffer
        if (buffer.trim() && !buffer.trim().startsWith(":")) {
          const data = buffer.trim().startsWith("data: ")
            ? buffer.trim().slice(6)
            : buffer.trim();
          try { processEvent(JSON.parse(data)); } catch {}
        }

        setSessions((prev) =>
          prev.map((s) =>
            s.id === sessionId ? { ...s, updatedAt: Date.now() } : s
          )
        );
      } catch (err) {
        console.error("Streaming error:", err);
      } finally {
        setIsLoading(false);
        setActiveAgents([]);
        setIsReasoningMode(false);
      }
    },
    [activeSessionId, roles, activeRoleId]
  );

  const handleCreateRole = useCallback(
    async (name: string, prompt: string) => {
      const role = await createRole(name, prompt);
      setRoles((prev) => [...prev, role]);
    },
    []
  );

  const handleDeleteRole = useCallback(
    async (id: string) => {
      await deleteRole(id);
      setRoles((prev) => prev.filter((r) => r.id !== id));
      if (activeRoleId === id) setActiveRoleId(null);
    },
    [activeRoleId]
  );

  const activeSession = sessions.find((s) => s.id === activeSessionId);

  const handleRepoLoaded = useCallback(
    async (
      repoName: string,
      files: { path: string; content: string; size: number }[]
    ) => {
      let sessionId = activeSessionId;
      if (!sessionId) {
        const session = await createSession(repoName);
        setSessions((prev) => [session, ...prev]);
        sessionId = session.id;
        setActiveSessionId(sessionId);
      }

      const { id, summary, filePaths } = await addRepoToSession(sessionId, repoName, files);
      setSessionRepoList((prev) => [
        ...prev,
        { id, repoName, summary, selectedFiles: files.length, totalFiles: files.length },
      ]);
      setRepoFilePaths((prev) => [...prev, ...filePaths.map((p) => `[${repoName}] ${p}`)]);
    },
    [activeSessionId]
  );

  const handleRepoRemove = useCallback(async (repoId: string) => {
    await removeRepoFromSession(repoId);
    setSessionRepoList((prev) => prev.filter((r) => r.id !== repoId));
    if (activeSessionId) {
      const paths = await getRepoFilePaths(activeSessionId);
      setRepoFilePaths(paths);
    }
  }, [activeSessionId]);

  const handleRepoToggleContext = useCallback(async (repoId: string, active: boolean) => {
    await toggleRepoContext(repoId, active);
    setSessionRepoList((prev) =>
      prev.map((r) => r.id === repoId ? { ...r, activeInContext: active } : r)
    );
  }, []);

  const handleRepoClear = useCallback(async () => {
    if (!activeSessionId) return;
    await clearRepoContext(activeSessionId);
    setRepoFilePaths([]);
    setIgnoredPaths([]);
    setSessionRepoList([]);
    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSessionId
          ? {
              ...s,
              repoPath: null,
              repoSummary: null,
              ignoredPaths: null,
              updatedAt: Date.now(),
            }
          : s
      )
    );
  }, [activeSessionId]);

  const handleIgnoredPathsChange = useCallback(
    async (paths: string[]) => {
      if (!activeSessionId) return;
      setIgnoredPaths(paths);
      const result = await updateIgnoredPaths(activeSessionId, paths);
      if (result) {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === activeSessionId
              ? {
                  ...s,
                  repoSummary: result.summary,
                  ignoredPaths: JSON.stringify(paths),
                  updatedAt: Date.now(),
                }
              : s
          )
        );
      }
    },
    [activeSessionId]
  );

  const handleGenerateSummary = useCallback(async () => {
    if (!activeSessionId || sessionRepoList.length === 0) return;
    setIsGeneratingSummary(true);
    try {
      // Summarize the first repo in the list (or we could do all of them)
      const firstRepo = sessionRepoList[0];
      await generateRepoSummary(activeSessionId, firstRepo.id);
      const updated = await getSessionRepos(activeSessionId);
      setSessionRepoList(updated);
    } catch (err) {
      console.error("Error generating summary:", err);
    } finally {
      setIsGeneratingSummary(false);
    }
  }, [activeSessionId, sessionRepoList]);

  const handleToggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  // ── Notes handlers ─────────────────────────────────────────────────────────

  const handlePin = useCallback(async (messageId: string, content: string) => {
    if (!activeSessionId) return;
    const note = await pinMessage(activeSessionId, messageId, content);
    setNotes((prev) => [...prev, note]);
    setPinnedIds((prev) => new Set([...prev, messageId]));
  }, [activeSessionId]);

  const handleUnpin = useCallback(async (messageId: string) => {
    await unpinMessage(messageId);
    setNotes((prev) => prev.filter((n) => !(n.type === "pin" && n.sourceMessageId === messageId)));
    setPinnedIds((prev) => { const next = new Set(prev); next.delete(messageId); return next; });
  }, []);

  const handleHighlight = useCallback(async (messageId: string, text: string, color: string) => {
    if (!activeSessionId) return;
    const note = await saveHighlight(activeSessionId, messageId, text, color as any);
    setNotes((prev) => [...prev, note]);
    setNotesOpen(true);
  }, [activeSessionId]);

  const handleSaveAsNote = useCallback(async (text: string) => {
    if (!activeSessionId) return;
    const note = await saveFreeNote(activeSessionId, text);
    setNotes((prev) => [...prev, note]);
    setNotesOpen(true);
  }, [activeSessionId]);

  const handleToggleSelectionMode = useCallback(() => {
    setSelectionMode((prev) => {
      if (prev) setSelectedIds(new Set());
      return !prev;
    });
  }, []);

  const handleExport = useCallback(
    async (format: "cursorrules" | "claude" | "prompt") => {
      if (!activeSessionId) return;

      const ids =
        selectionMode && selectedIds.size > 0
          ? Array.from(selectedIds)
          : undefined;

      const { filename, content } = await exportSession(
        activeSessionId,
        format,
        ids
      );

      const blob = new Blob([content], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    },
    [activeSessionId, selectionMode, selectedIds]
  );

  return (
    <div className="flex h-dvh h-screen">
      {/* New Session Modal */}
      {showNewSessionModal && (
        <NewSessionModal
          sessions={sessions}
          onConfirm={handleCreateSession}
          onCancel={() => setShowNewSessionModal(false)}
        />
      )}

      {/* Mobile top bar */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-30 h-14 bg-card/95 backdrop-blur-sm border-b border-border flex items-center justify-between px-2 pt-safe">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-3 -ml-1 rounded-xl active:bg-muted transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse-glow" />
            <span className="font-mono text-xs font-bold tracking-wider text-accent">
              PLANNER
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {activeSession && (
            <span className="text-[11px] text-muted-foreground truncate max-w-28 font-mono">
              {activeSession.title}
            </span>
          )}
          <button
            onClick={() => setNotesOpen(true)}
            className="p-3 rounded-xl active:bg-muted text-muted-foreground transition-colors relative"
          >
            <StickyNote className="w-4 h-4" />
            {notes.length > 0 && (
              <span className="absolute top-1.5 right-1.5 w-3 h-3 rounded-full bg-accent text-[8px] font-bold text-black flex items-center justify-center">
                {notes.length > 9 ? "9+" : notes.length}
              </span>
            )}
          </button>
          {activeSessionId && (
            <button
              onClick={() => handleExport("prompt")}
              className="p-3 rounded-xl active:bg-muted text-muted-foreground transition-colors"
            >
              <Download className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      <Sidebar
        sessions={sessions}
        activeSessionId={activeSessionId}
        roles={roles}
        activeRoleId={activeRoleId}
        onNewSession={handleNewSession}
        onSelectSession={handleSelectSession}
        onDeleteSession={handleDeleteSession}
        onSelectRole={setActiveRoleId}
        onCreateRole={handleCreateRole}
        onDeleteRole={handleDeleteRole}
        onExport={handleExport}
        selectionMode={selectionMode}
        selectedCount={selectedIds.size}
        onToggleSelectionMode={handleToggleSelectionMode}
        repoPath={activeSession?.repoPath ?? null}
        repoSummary={activeSession?.repoSummary ?? null}
        repoFilePaths={repoFilePaths}
        ignoredPaths={ignoredPaths}
        sessionRepos={sessionRepoList}
        onRepoLoaded={handleRepoLoaded}
        onRepoClear={handleRepoClear}
        onRepoRemove={handleRepoRemove}
        onRepoToggleContext={handleRepoToggleContext}
        onIgnoredPathsChange={handleIgnoredPathsChange}
        onGenerateSummary={handleGenerateSummary}
        isGeneratingSummary={isGeneratingSummary}
        mobileOpen={sidebarOpen}
        onMobileClose={() => setSidebarOpen(false)}
        notesCount={notes.length}
        onOpenNotes={() => setNotesOpen(true)}
      />

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 pt-14 md:pt-0">
        {godModeActive && (
          <GodModeBanner
            parentTitle={godModeParentTitle}
            estimatedTokens={godModeEstimatedTokens}
          />
        )}
        <AgentProgress
          isLoading={isLoading}
          activeRepos={sessionRepoList.filter((r) => r.activeInContext).length}
          agents={activeAgents}
          reasoningMode={isReasoningMode}
        />
        <ChatArea
          messages={messages}
          selectionMode={selectionMode}
          selectedIds={selectedIds}
          pinnedIds={pinnedIds}
          onToggleSelect={handleToggleSelect}
          onPin={handlePin}
          onUnpin={handleUnpin}
          onHighlight={handleHighlight}
          onSaveAsNote={handleSaveAsNote}
        />
        <ChatInput
          onSend={handleSend}
          isLoading={isLoading}
          tokenUsage={tokenUsage}
        />
      </div>

      {/* Notes panel */}
      <Notepad
        sessionId={activeSessionId}
        notes={notes}
        onNotesChange={setNotes}
        open={notesOpen}
        onClose={() => setNotesOpen(false)}
      />
    </div>
  );
}
