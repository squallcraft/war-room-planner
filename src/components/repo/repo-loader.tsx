"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import {
  FolderOpen, Upload, X, Loader2,
  ShieldAlert,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface DirHandle {
  readonly kind: "directory";
  readonly name: string;
  values(): AsyncIterableIterator<DirHandle | FileHandle>;
}

interface FileHandle {
  readonly kind: "file";
  readonly name: string;
  getFile(): Promise<File>;
}

const ALLOWED_EXTENSIONS = new Set([
  ".ts", ".tsx", ".js", ".jsx", ".md", ".json", ".sql", ".env.example",
]);

const IGNORED_DIRS = new Set([
  "node_modules", ".git", "dist", "build", ".next", ".turbo", ".cache",
  "coverage", "__pycache__", ".svn", "venv", ".venv", "env", ".env",
  "site-packages", "__pypackages__", ".tox", ".pytest_cache",
]);

const SECRET_PATTERNS = /password|secret|api_key|apikey|token|private_key|credentials/i;

function isAllowedFile(name: string): boolean {
  if (name === ".env.example") return true;
  const dot = name.lastIndexOf(".");
  if (dot === -1) return false;
  return ALLOWED_EXTENSIONS.has(name.slice(dot));
}

function isEnvFile(name: string): boolean {
  return /^\.env(\..+)?$/.test(name) && name !== ".env.example";
}

export interface RepoFile {
  path: string;
  content: string;
  size: number;
}

interface RepoLoaderProps {
  sessionId: string | null;
  ignoredPaths: string[];
  onRepoLoaded: (repoName: string, files: RepoFile[]) => Promise<void>;
  onRepoClear: () => Promise<void>;
  onIgnoredPathsChange: (paths: string[]) => Promise<void>;
}

async function readDirectoryHandle(
  dirHandle: DirHandle,
  basePath: string,
  ignoredSet: Set<string>,
  counter: { count: number },
  onProgress: (n: number) => void
): Promise<{ files: RepoFile[]; warnings: string[] }> {
  const files: RepoFile[] = [];
  const warnings: string[] = [];

  for await (const entry of dirHandle.values()) {
    const entryPath = basePath ? `${basePath}/${entry.name}` : entry.name;

    if (entry.kind === "directory") {
      if (IGNORED_DIRS.has(entry.name) || ignoredSet.has(entryPath)) continue;
      const sub = await readDirectoryHandle(
        entry as DirHandle, entryPath, ignoredSet, counter, onProgress
      );
      files.push(...sub.files);
      warnings.push(...sub.warnings);
    } else if (entry.kind === "file") {
      if (isEnvFile(entry.name)) {
        warnings.push(`Archivo sensible detectado: ${entryPath}`);
        continue;
      }
      if (!isAllowedFile(entry.name)) continue;

      try {
        const file = await (entry as FileHandle).getFile();
        if (file.size > 512 * 1024) continue;
        const content = await file.text();

        if (SECRET_PATTERNS.test(content.slice(0, 2000))) {
          warnings.push(`Posibles secretos en: ${entryPath}`);
        }

        files.push({ path: entryPath, content, size: file.size });
        counter.count++;
        onProgress(counter.count);
      } catch {
        // skip unreadable
      }
    }
  }

  return { files, warnings };
}

async function readDroppedEntry(
  entry: FileSystemEntry,
  basePath: string,
  ignoredSet: Set<string>,
  counter: { count: number },
  onProgress: (n: number) => void
): Promise<{ files: RepoFile[]; warnings: string[] }> {
  const files: RepoFile[] = [];
  const warnings: string[] = [];

  if (entry.isDirectory) {
    if (IGNORED_DIRS.has(entry.name) || ignoredSet.has(basePath || entry.name))
      return { files, warnings };

    const dirReader = (entry as FileSystemDirectoryEntry).createReader();
    const entries = await new Promise<FileSystemEntry[]>((resolve, reject) => {
      const all: FileSystemEntry[] = [];
      const readBatch = () => {
        dirReader.readEntries((batch) => {
          if (batch.length === 0) resolve(all);
          else { all.push(...batch); readBatch(); }
        }, reject);
      };
      readBatch();
    });

    for (const child of entries) {
      const childPath = basePath ? `${basePath}/${child.name}` : child.name;
      const sub = await readDroppedEntry(child, childPath, ignoredSet, counter, onProgress);
      files.push(...sub.files);
      warnings.push(...sub.warnings);
    }
  } else if (entry.isFile) {
    if (isEnvFile(entry.name)) {
      warnings.push(`Archivo sensible detectado: ${basePath || entry.name}`);
      return { files, warnings };
    }
    if (!isAllowedFile(entry.name)) return { files, warnings };

    const file = await new Promise<File>((resolve, reject) => {
      (entry as FileSystemFileEntry).file(resolve, reject);
    });
    if (file.size > 512 * 1024) return { files, warnings };
    const content = await file.text();
    const entryPath = basePath || entry.name;

    if (SECRET_PATTERNS.test(content.slice(0, 2000))) {
      warnings.push(`Posibles secretos en: ${entryPath}`);
    }

    files.push({ path: entryPath, content, size: file.size });
    counter.count++;
    onProgress(counter.count);
  }

  return { files, warnings };
}

function Toast({ message, variant = "info", onDismiss }: {
  message: string;
  variant?: "info" | "warning";
  onDismiss: () => void;
}) {
  useEffect(() => {
    const t = setTimeout(onDismiss, variant === "warning" ? 8000 : 4000);
    return () => clearTimeout(t);
  }, [onDismiss, variant]);

  return (
    <div className={cn(
      "flex items-start gap-2 p-2.5 rounded-lg text-[11px] animate-slide-up",
      variant === "warning"
        ? "bg-red-500/15 border border-red-500/30 text-red-300"
        : "bg-emerald-500/15 border border-emerald-500/30 text-emerald-300"
    )}>
      {variant === "warning" && <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />}
      <span className="flex-1 leading-relaxed">{message}</span>
      <button onClick={onDismiss} className="shrink-0 opacity-60 hover:opacity-100">
        <X className="w-3 h-3" />
      </button>
    </div>
  );
}

export function RepoLoader({
  sessionId,
  ignoredPaths,
  onRepoLoaded,
  onRepoClear,
  onIgnoredPathsChange,
}: RepoLoaderProps) {
  const [loading, setLoading] = useState(false);
  const [progressCount, setProgressCount] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<{ id: number; message: string; variant: "info" | "warning" }[]>([]);
  const [newExclusion, setNewExclusion] = useState("");
  const toastIdRef = useRef(0);
  const dropRef = useRef<HTMLDivElement>(null);

  const addToast = useCallback((message: string, variant: "info" | "warning" = "info") => {
    const id = ++toastIdRef.current;
    setToasts((prev) => [...prev, { id, message, variant }]);
  }, []);

  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const processResult = useCallback(
    async (repoName: string, files: RepoFile[], warnings: string[]) => {
      if (files.length === 0) {
        setError("No se encontraron archivos válidos");
        return;
      }
      for (const w of warnings) addToast(w, "warning");
      addToast(`Repo cargado: ${files.length} archivos`, "info");
      try {
        await onRepoLoaded(repoName, files);
        setError(null);
      } catch {
        setError("Error al guardar el repositorio");
      }
    },
    [onRepoLoaded, addToast]
  );

  const handlePickDirectory = useCallback(async () => {
    if (!sessionId) return;
    if (!(window as any).showDirectoryPicker) {
      setError("Tu navegador no soporta selección de carpetas. Usa Chrome o Edge.");
      return;
    }
    try {
      setLoading(true);
      setProgressCount(0);
      setError(null);
      const picker = (window as any).showDirectoryPicker;
      const dirHandle: DirHandle = await picker({ mode: "read" });
      const ignoredSet = new Set(ignoredPaths);
      const { files, warnings } = await readDirectoryHandle(
        dirHandle, "", ignoredSet, { count: 0 }, setProgressCount
      );
      await processResult(dirHandle.name, files, warnings);
    } catch (e: any) {
      if (e?.name !== "AbortError") setError("Error al leer la carpeta");
    } finally {
      setLoading(false);
    }
  }, [sessionId, ignoredPaths, processResult]);

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      if (!sessionId) return;
      setLoading(true);
      setProgressCount(0);
      setError(null);
      try {
        const items = Array.from(e.dataTransfer.items);
        const allFiles: RepoFile[] = [];
        const allWarnings: string[] = [];
        let repoName = "repositorio";
        const ignoredSet = new Set(ignoredPaths);
        const counter = { count: 0 };

        for (const item of items) {
          if ("getAsFileSystemHandle" in item) {
            const handle = await (item as any).getAsFileSystemHandle() as DirHandle | FileHandle | null;
            if (handle?.kind === "directory") {
              repoName = handle.name;
              const { files, warnings } = await readDirectoryHandle(
                handle as DirHandle, "", ignoredSet, counter, setProgressCount
              );
              allFiles.push(...files);
              allWarnings.push(...warnings);
            }
          } else {
            const entry = item.webkitGetAsEntry?.();
            if (entry?.isDirectory) {
              repoName = entry.name;
              const { files, warnings } = await readDroppedEntry(
                entry, "", ignoredSet, counter, setProgressCount
              );
              allFiles.push(...files);
              allWarnings.push(...warnings);
            }
          }
        }
        await processResult(repoName, allFiles, allWarnings);
      } catch {
        setError("Error al procesar la carpeta");
      } finally {
        setLoading(false);
      }
    },
    [sessionId, ignoredPaths, processResult]
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent) => { e.preventDefault(); if (sessionId) setDragOver(true); },
    [sessionId]
  );

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
  }, []);

  const handleAddExclusion = useCallback(() => {
    const trimmed = newExclusion.trim();
    if (!trimmed || ignoredPaths.includes(trimmed)) return;
    setNewExclusion("");
    onIgnoredPathsChange([...ignoredPaths, trimmed]);
  }, [newExclusion, ignoredPaths, onIgnoredPathsChange]);

  const handleRemoveExclusion = useCallback(
    (path: string) => {
      onIgnoredPathsChange(ignoredPaths.filter((p) => p !== path));
    },
    [ignoredPaths, onIgnoredPathsChange]
  );

  return (
    <div className="space-y-2">
      {/* Toasts */}
      {toasts.length > 0 && (
        <div className="space-y-1">
          {toasts.length > 1 && (
            <button
              onClick={() => setToasts([])}
              className="w-full flex items-center justify-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-mono text-muted-foreground/60 hover:text-foreground hover:bg-muted/50 transition-colors"
            >
              <X className="w-3 h-3" />
              Cerrar todas ({toasts.length})
            </button>
          )}
          {toasts.map((t) => (
            <Toast key={t.id} message={t.message} variant={t.variant} onDismiss={() => removeToast(t.id)} />
          ))}
        </div>
      )}

      {/* Drop zone — always visible so users can add more repos */}
      <div
        ref={dropRef}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={cn(
          "relative rounded-xl border-2 border-dashed p-4 transition-all duration-200 text-center",
          !sessionId && "opacity-40 pointer-events-none",
          dragOver
            ? "border-accent bg-accent/10 scale-[1.02]"
            : "border-border/50 hover:border-border",
          loading && "pointer-events-none"
        )}
      >
        {loading ? (
          <div className="flex flex-col items-center gap-2 py-1">
            <Loader2 className="w-5 h-5 text-accent animate-spin" />
            <p className="text-[11px] text-muted-foreground">
              Analizando... {progressCount} archivos
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 py-1">
            <Upload className="w-5 h-5 text-muted-foreground" />
            <p className="text-[11px] text-muted-foreground leading-tight">
              Arrastra una carpeta aquí
            </p>
            <button
              onClick={handlePickDirectory}
              disabled={!sessionId}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted hover:bg-muted/80 text-xs text-foreground transition-colors disabled:opacity-40"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Seleccionar carpeta
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-1.5 px-2">
          <X className="w-3 h-3 text-destructive shrink-0" />
          <p className="text-[10px] text-destructive">{error}</p>
        </div>
      )}
    </div>
  );
}
