"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  MessageSquare,
  Trash2,
  Shield,
  Download,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeft,
  FolderGit2,
  Zap,
  Loader2,
  RotateCcw,
  X,
  LogOut,
  HardDrive,
  Brain,
  BrainCircuit,
  Files,
  StickyNote,
} from "lucide-react";
import { cn, formatTimestamp } from "@/lib/utils";
import type { Session, AgentRole } from "@/types";
import { RoleManager } from "./role-manager";
import { ExportPanel } from "./export-panel";
import { RepoLoader } from "../repo/repo-loader";
import { RepoTree } from "../repo/repo-tree";
import { FileSelector } from "../repo/file-selector";

const SIDEBAR_KEY = "planner-sidebar";
const SIDEBAR_WIDTH_KEY = "planner-sidebar-width";
const MIN_WIDTH = 200;
const MAX_WIDTH = 600;
const DEFAULT_WIDTH = 288; // w-72

interface SidebarProps {
  sessions: Session[];
  activeSessionId: string | null;
  roles: AgentRole[];
  activeRoleId: string | null;
  onNewSession: () => void;
  onSelectSession: (id: string) => void;
  onDeleteSession: (id: string) => void;
  onSelectRole: (id: string | null) => void;
  onCreateRole: (name: string, prompt: string) => void;
  onDeleteRole: (id: string) => void;
  onExport: (format: "cursorrules" | "claude" | "prompt") => void;
  selectionMode: boolean;
  selectedCount: number;
  onToggleSelectionMode: () => void;
  notesCount: number;
  onOpenNotes: () => void;
  repoPath: string | null;
  repoSummary: string | null;
  repoFilePaths: string[];
  ignoredPaths: string[];
  sessionRepos: { id: string; repoName: string; summary: string; activeInContext?: boolean | null; selectedFiles?: number; totalFiles?: number }[];
  onRepoLoaded: (repoName: string, files: { path: string; content: string; size: number }[]) => Promise<void>;
  onRepoClear: () => Promise<void>;
  onRepoRemove: (repoId: string) => Promise<void>;
  onRepoToggleContext: (repoId: string, active: boolean) => Promise<void>;
  onIgnoredPathsChange: (paths: string[]) => Promise<void>;
  onGenerateSummary: () => Promise<void>;
  isGeneratingSummary: boolean;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export function Sidebar({
  sessions,
  activeSessionId,
  roles,
  activeRoleId,
  onNewSession,
  onSelectSession,
  onDeleteSession,
  onSelectRole,
  onCreateRole,
  onDeleteRole,
  onExport,
  selectionMode,
  selectedCount,
  onToggleSelectionMode,
  notesCount,
  onOpenNotes,
  repoPath,
  repoSummary,
  repoFilePaths,
  ignoredPaths,
  sessionRepos,
  onRepoLoaded,
  onRepoClear,
  onRepoRemove,
  onRepoToggleContext,
  onIgnoredPathsChange,
  onGenerateSummary,
  isGeneratingSummary,
  mobileOpen,
  onMobileClose,
}: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_WIDTH);
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const [sessionsOpen, setSessionsOpen] = useState(true);
  const [repoOpen, setRepoOpen] = useState(true);
  const [rolesOpen, setRolesOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [fileSelectorRepo, setFileSelectorRepo] = useState<{ id: string; repoName: string } | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SIDEBAR_KEY);
      if (saved === "collapsed") setCollapsed(true);
      const savedWidth = localStorage.getItem(SIDEBAR_WIDTH_KEY);
      if (savedWidth) setSidebarWidth(Number(savedWidth));
    } catch {}
  }, []);

  const startResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);

    const startX = e.clientX;
    const startWidth = sidebarRef.current?.offsetWidth ?? sidebarWidth;

    const onMove = (ev: MouseEvent) => {
      const newWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, startWidth + ev.clientX - startX));
      setSidebarWidth(newWidth);
    };

    const onUp = (ev: MouseEvent) => {
      const newWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, startWidth + ev.clientX - startX));
      setSidebarWidth(newWidth);
      try { localStorage.setItem(SIDEBAR_WIDTH_KEY, String(newWidth)); } catch {}
      setIsResizing(false);
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    };

    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  }, [sidebarWidth]);

  const handleCollapse = (val: boolean) => {
    setCollapsed(val);
    try {
      localStorage.setItem(SIDEBAR_KEY, val ? "collapsed" : "open");
    } catch {}
  };

  const router = useRouter();

  const handleResetPrefs = () => {
    try {
      localStorage.removeItem("planner-prefs");
      localStorage.removeItem(SIDEBAR_KEY);
    } catch {}
    window.location.reload();
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const sidebarContent = (
    <>
      {/* Header */}
      <div className="px-4 py-4 border-b border-border flex items-center justify-between pt-safe">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-accent animate-pulse-glow" />
          <span className="font-mono text-sm font-bold tracking-wider text-accent">PLANNER</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onOpenNotes}
            className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-accent transition-colors relative"
            title="Notas"
          >
            <StickyNote className="w-4 h-4" />
            {notesCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-accent text-[9px] font-bold text-black flex items-center justify-center">
                {notesCount > 9 ? "9+" : notesCount}
              </span>
            )}
          </button>
          <button
            onClick={() => handleCollapse(true)}
            className="hidden md:block p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
          <button
            onClick={onMobileClose}
            className="md:hidden p-2 -mr-1 rounded-xl active:bg-muted text-muted-foreground transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* New Session */}
      <div className="px-3 py-3">
        <button
          onClick={onNewSession}
          className="w-full flex items-center gap-2 px-3 py-3 md:py-2.5 rounded-xl bg-accent/10 text-accent active:bg-accent/20 md:hover:bg-accent/20 transition-colors text-sm font-medium"
        >
          <Plus className="w-4 h-4" />
          Nueva sesión
        </button>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto overscroll-contain">
        {/* Sessions */}
        <div className="px-3">
          <button
            onClick={() => setSessionsOpen(!sessionsOpen)}
            className="flex items-center gap-2 w-full px-2 py-2 text-xs font-mono uppercase text-muted-foreground active:text-foreground md:hover:text-foreground transition-colors"
          >
            {sessionsOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            Sesiones ({sessions.length})
          </button>
          {sessionsOpen && (
            <div className="space-y-0.5 pb-2">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className={cn(
                    "group flex items-center gap-2 px-3 py-3 md:py-2 rounded-lg cursor-pointer transition-colors",
                    s.id === activeSessionId
                      ? "bg-muted border border-border"
                      : "active:bg-muted/50 md:hover:bg-muted/50"
                  )}
                  onClick={() => onSelectSession(s.id)}
                >
                  <MessageSquare className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm truncate">{s.title}</p>
                    <p className="text-[10px] font-mono text-muted-foreground">
                      {formatTimestamp(s.updatedAt)}
                    </p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSession(s.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1.5 rounded active:bg-destructive/20 md:hover:bg-destructive/20 text-muted-foreground active:text-destructive md:hover:text-destructive transition-all md:p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5 md:w-3 md:h-3" />
                  </button>
                </div>
              ))}
              {sessions.length === 0 && (
                <p className="text-xs text-muted-foreground px-3 py-2">Sin sesiones</p>
              )}
            </div>
          )}
        </div>

        {/* Repositorios Locales */}
        <div className="px-3 mt-2">
          <button
            onClick={() => setRepoOpen(!repoOpen)}
            className="flex items-center gap-2 w-full px-2 py-2 text-xs font-mono uppercase text-muted-foreground active:text-foreground md:hover:text-foreground transition-colors"
          >
            {repoOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            <FolderGit2 className="w-3 h-3" />
            Repos ({sessionRepos.length})
          </button>
          {repoOpen && (
            <div className="pb-2 px-1 space-y-2">
              {sessionRepos.length > 0 && (
                <div className="space-y-1.5">
                  {sessionRepos.map((repo) => {
                    const isActive = !!repo.activeInContext;
                    return (
                      <div
                        key={repo.id}
                        className={cn(
                          "rounded-lg border transition-colors",
                          isActive
                            ? "bg-emerald-500/10 border-emerald-500/30"
                            : "bg-muted/30 border-border/50"
                        )}
                      >
                        <div className="flex items-start gap-2 px-2.5 py-2">
                          <HardDrive className={cn("w-3.5 h-3.5 mt-0.5 shrink-0", isActive ? "text-emerald-400" : "text-muted-foreground")} />
                          <div className="flex-1 min-w-0">
                            <p className={cn("text-xs font-medium truncate", isActive ? "text-emerald-300" : "text-foreground/70")}>{repo.repoName}</p>
                            <p className="text-[10px] font-mono text-muted-foreground/60">
                              {isActive && repo.selectedFiles !== undefined && repo.totalFiles !== undefined
                                ? <span className={cn(repo.selectedFiles < repo.totalFiles ? "text-yellow-400/70" : "text-emerald-400/70")}>
                                    {repo.selectedFiles}/{repo.totalFiles} archivos
                                  </span>
                                : repo.summary
                              }
                            </p>
                          </div>
                          {/* Toggle context button */}
                          <button
                            onClick={() => onRepoToggleContext(repo.id, !isActive)}
                            className={cn(
                              "p-1 rounded transition-all shrink-0",
                              isActive
                                ? "text-emerald-400 hover:bg-emerald-500/20"
                                : "text-muted-foreground/40 hover:text-emerald-400 hover:bg-emerald-500/10"
                            )}
                            title={isActive ? "Excluir del contexto" : "Incluir en contexto"}
                          >
                            {isActive ? <Brain className="w-3.5 h-3.5" /> : <BrainCircuit className="w-3.5 h-3.5" />}
                          </button>
                          {/* File selector button */}
                          <button
                            onClick={() => setFileSelectorRepo({ id: repo.id, repoName: repo.repoName })}
                            className="p-1 rounded hover:bg-muted text-muted-foreground/40 hover:text-accent transition-all shrink-0"
                            title="Seleccionar archivos"
                          >
                            <Files className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onRepoRemove(repo.id)}
                            className="p-1 rounded hover:bg-destructive/20 text-muted-foreground/40 hover:text-destructive transition-all shrink-0"
                            title="Eliminar repo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {isActive && (
                          <div className="px-2.5 pb-1.5">
                            <span className="inline-flex items-center gap-1 text-[9px] font-mono uppercase tracking-wider text-emerald-400/70">
                              <Brain className="w-2.5 h-2.5" /> en contexto
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Drop zone to add more repos */}
              <RepoLoader
                sessionId={activeSessionId}
                ignoredPaths={ignoredPaths}
                onRepoLoaded={onRepoLoaded}
                onRepoClear={onRepoClear}
                onIgnoredPathsChange={onIgnoredPathsChange}
              />

              {repoFilePaths.length > 0 && (
                <>
                  <RepoTree paths={repoFilePaths} />
                  {sessionRepos.length > 0 && (
                    <button
                      onClick={onGenerateSummary}
                      disabled={isGeneratingSummary}
                      className={cn(
                        "w-full flex items-center justify-center gap-1.5 px-3 py-2 md:py-1.5 rounded-lg text-[11px] font-medium transition-colors",
                        isGeneratingSummary
                          ? "bg-muted text-muted-foreground cursor-wait"
                          : "bg-grok/10 text-grok active:bg-grok/20 md:hover:bg-grok/20"
                      )}
                    >
                      {isGeneratingSummary ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Zap className="w-3 h-3" />
                      )}
                      {isGeneratingSummary ? "Generando resumen..." : "Resumir todos con Grok"}
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Roles */}
        <div className="px-3 mt-2">
          <button
            onClick={() => setRolesOpen(!rolesOpen)}
            className="flex items-center gap-2 w-full px-2 py-2 text-xs font-mono uppercase text-muted-foreground active:text-foreground md:hover:text-foreground transition-colors"
          >
            {rolesOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            <Shield className="w-3 h-3" />
            Roles / System Prompts
          </button>
          {rolesOpen && (
            <RoleManager
              roles={roles}
              activeRoleId={activeRoleId}
              onSelectRole={onSelectRole}
              onCreateRole={onCreateRole}
              onDeleteRole={onDeleteRole}
            />
          )}
        </div>

        {/* Export */}
        <div className="px-3 mt-2">
          <button
            onClick={() => setExportOpen(!exportOpen)}
            className="flex items-center gap-2 w-full px-2 py-2 text-xs font-mono uppercase text-muted-foreground active:text-foreground md:hover:text-foreground transition-colors"
          >
            {exportOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            <Download className="w-3 h-3" />
            Exportar Handoff
          </button>
          {exportOpen && (
            <ExportPanel
              onExport={onExport}
              hasSession={!!activeSessionId}
              selectionMode={selectionMode}
              selectedCount={selectedCount}
              onToggleSelectionMode={onToggleSelectionMode}
            />
          )}
        </div>
      </div>

      {/* File Selector Modal */}
      {fileSelectorRepo && (
        <FileSelector
          repoId={fileSelectorRepo.id}
          repoName={fileSelectorRepo.repoName}
          onClose={() => setFileSelectorRepo(null)}
        />
      )}

      {/* Banner + Actions */}
      <div className="border-t border-border pb-safe">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/header-banner.png"
          alt="Planner War Room"
          className="w-full h-auto opacity-80"
          draggable={false}
        />
        <div className="px-3 py-1.5 flex items-center gap-2">
          <button
            onClick={handleResetPrefs}
            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 text-[10px] font-mono uppercase text-muted-foreground/50 active:text-destructive md:hover:text-destructive transition-colors rounded-lg active:bg-destructive/5 md:hover:bg-destructive/5"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            Reset
          </button>
          <div className="w-px h-4 bg-border" />
          <button
            onClick={handleLogout}
            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 text-[10px] font-mono uppercase text-muted-foreground/50 active:text-destructive md:hover:text-destructive transition-colors rounded-lg active:bg-destructive/5 md:hover:bg-destructive/5"
          >
            <LogOut className="w-2.5 h-2.5" />
            Salir
          </button>
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* Desktop collapsed sidebar */}
      {collapsed && (
        <div className="hidden md:flex w-12 bg-card border-r border-border flex-col items-center py-4 gap-4">
          <button
            onClick={() => handleCollapse(false)}
            className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
          <button
            onClick={onNewSession}
            className="p-2 rounded-lg bg-accent/10 text-accent hover:bg-accent/20 transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Mobile backdrop */}
      <div
        className={cn(
          "fixed inset-0 z-40 bg-black/60 transition-opacity duration-300 md:hidden",
          mobileOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        )}
        onClick={onMobileClose}
      />

      {/* Full sidebar: mobile drawer + desktop fixed */}
      <div
        ref={sidebarRef}
        style={{ width: collapsed ? undefined : sidebarWidth }}
        className={cn(
          "bg-card border-r border-border flex flex-col h-full relative",
          "fixed inset-y-0 left-0 z-50 w-[85vw] max-w-80 transition-transform duration-300 ease-out",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          collapsed
            ? "md:hidden"
            : "md:relative md:max-w-none md:translate-x-0 md:z-auto md:transition-none",
          isResizing && "select-none"
        )}
      >
        {sidebarContent}

        {/* Resize handle — desktop only */}
        {!collapsed && (
          <div
            onMouseDown={startResize}
            className={cn(
              "hidden md:block absolute top-0 right-0 w-1 h-full cursor-col-resize z-10 group",
              "hover:bg-accent/40 transition-colors duration-150",
              isResizing && "bg-accent/60"
            )}
            title="Arrastra para redimensionar"
          >
            {/* Visual indicator dot in the middle */}
            <div className="absolute top-1/2 -translate-y-1/2 left-1/2 -translate-x-1/2 w-1 h-8 rounded-full bg-border group-hover:bg-accent/60 transition-colors" />
          </div>
        )}
      </div>

      {/* Overlay to block interactions while resizing */}
      {isResizing && (
        <div className="fixed inset-0 z-[9999] cursor-col-resize" />
      )}
    </>
  );
}
