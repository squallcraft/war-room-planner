"use client";

import { useState, useEffect, useCallback, useTransition } from "react";
import { Files, CheckSquare, Square, X, Search, Loader2, ChevronRight, ChevronDown } from "lucide-react";
import { cn, estimateTokens } from "@/lib/utils";
import { getRepoFileSelection, toggleRepoFile, setAllRepoFiles } from "@/actions/repo";

interface FileSelectorProps {
  repoId: string;
  repoName: string;
  onClose: () => void;
}

interface FileEntry {
  filePath: string;
  active: boolean | null;
}

// Build a folder tree from flat paths
function buildTree(files: FileEntry[]): Record<string, FileEntry[]> {
  const tree: Record<string, FileEntry[]> = {};
  for (const f of files) {
    const parts = f.filePath.split("/");
    const folder = parts.length > 1 ? parts.slice(0, -1).join("/") : "";
    if (!tree[folder]) tree[folder] = [];
    tree[folder].push(f);
  }
  return tree;
}

export function FileSelector({ repoId, repoName, onClose }: FileSelectorProps) {
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [isPending, startTransition] = useTransition();
  const [openFolders, setOpenFolders] = useState<Set<string>>(new Set());

  useEffect(() => {
    getRepoFileSelection(repoId).then((data) => {
      setFiles(data.map((d) => ({ filePath: d.filePath, active: d.active })));
      // Open all folders by default
      const folders = new Set(
        data.map((d) => {
          const parts = d.filePath.split("/");
          return parts.length > 1 ? parts.slice(0, -1).join("/") : "";
        })
      );
      setOpenFolders(folders);
      setLoading(false);
    });
  }, [repoId]);

  const handleToggleFile = useCallback((filePath: string, current: boolean | null) => {
    const next = !current;
    setFiles((prev) => prev.map((f) => f.filePath === filePath ? { ...f, active: next } : f));
    startTransition(() => toggleRepoFile(repoId, filePath, next));
  }, [repoId]);

  const handleSelectAll = useCallback((active: boolean) => {
    setFiles((prev) => prev.map((f) => ({ ...f, active })));
    startTransition(() => setAllRepoFiles(repoId, active));
  }, [repoId]);

  const toggleFolder = useCallback((folder: string) => {
    setOpenFolders((prev) => {
      const next = new Set(prev);
      if (next.has(folder)) next.delete(folder);
      else next.add(folder);
      return next;
    });
  }, []);

  const filtered = search
    ? files.filter((f) => f.filePath.toLowerCase().includes(search.toLowerCase()))
    : files;

  const activeCount = files.filter((f) => f.active).length;
  const activeTokens = files
    .filter((f) => f.active)
    .reduce((sum, f) => sum + estimateTokens(f.filePath) * 10, 0); // rough per-path estimate

  const tree = buildTree(filtered);
  const folders = Object.keys(tree).sort();

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/70">
      <div className="w-full max-w-lg bg-card border border-border rounded-2xl shadow-2xl flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
          <Files className="w-4 h-4 text-accent shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{repoName}</p>
            <p className="text-[10px] font-mono text-muted-foreground">
              {activeCount}/{files.length} archivos en contexto
              {activeCount > 0 && (
                <span className={cn(
                  "ml-2",
                  activeTokens > 100_000 ? "text-red-400" : activeTokens > 40_000 ? "text-yellow-400" : "text-emerald-400"
                )}>
                  ~{(activeTokens / 1000).toFixed(0)}k tokens est.
                </span>
              )}
            </p>
          </div>
          {isPending && <Loader2 className="w-3.5 h-3.5 text-muted-foreground animate-spin shrink-0" />}
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Controls */}
        <div className="px-3 py-2 border-b border-border flex items-center gap-2">
          <div className="flex-1 relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input
              type="text"
              placeholder="Buscar archivo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-muted/50 border border-border rounded-lg pl-8 pr-3 py-1.5 text-xs placeholder:text-muted-foreground/50 focus:outline-none focus:border-accent/50"
            />
          </div>
          <button
            onClick={() => handleSelectAll(true)}
            className="px-2.5 py-1.5 text-[10px] font-mono rounded-lg bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 transition-colors whitespace-nowrap"
          >
            Todo
          </button>
          <button
            onClick={() => handleSelectAll(false)}
            className="px-2.5 py-1.5 text-[10px] font-mono rounded-lg bg-muted text-muted-foreground hover:bg-muted/80 transition-colors whitespace-nowrap"
          >
            Ninguno
          </button>
        </div>

        {/* File list */}
        <div className="flex-1 overflow-y-auto py-1">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-8">Sin resultados</p>
          ) : (
            <div className="space-y-0.5 px-2">
              {folders.map((folder) => {
                const folderFiles = tree[folder];
                const isOpen = openFolders.has(folder);
                const allActive = folderFiles.every((f) => f.active);
                const someActive = folderFiles.some((f) => f.active);

                return (
                  <div key={folder || "__root__"}>
                    {folder && (
                      <button
                        onClick={() => toggleFolder(folder)}
                        className="flex items-center gap-1.5 w-full px-2 py-1.5 rounded-lg hover:bg-muted/50 text-left group"
                      >
                        {isOpen
                          ? <ChevronDown className="w-3 h-3 text-muted-foreground shrink-0" />
                          : <ChevronRight className="w-3 h-3 text-muted-foreground shrink-0" />
                        }
                        <span className={cn(
                          "text-[11px] font-mono flex-1 truncate",
                          allActive ? "text-foreground/80" : someActive ? "text-foreground/60" : "text-muted-foreground/50"
                        )}>
                          {folder}/
                        </span>
                        <span className={cn(
                          "text-[9px] font-mono shrink-0",
                          allActive ? "text-emerald-400/70" : someActive ? "text-yellow-400/70" : "text-muted-foreground/40"
                        )}>
                          {folderFiles.filter((f) => f.active).length}/{folderFiles.length}
                        </span>
                      </button>
                    )}
                    {(isOpen || !folder) && folderFiles.map((f) => {
                      const fileName = f.filePath.split("/").pop()!;
                      return (
                        <button
                          key={f.filePath}
                          onClick={() => handleToggleFile(f.filePath, f.active)}
                          className={cn(
                            "flex items-center gap-2 w-full px-2 py-1.5 rounded-lg text-left transition-colors",
                            f.active
                              ? "hover:bg-emerald-500/10"
                              : "hover:bg-muted/30 opacity-50"
                          )}
                          style={{ paddingLeft: folder ? "1.75rem" : "0.5rem" }}
                        >
                          {f.active
                            ? <CheckSquare className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            : <Square className="w-3.5 h-3.5 text-muted-foreground/40 shrink-0" />
                          }
                          <span className={cn(
                            "text-[11px] font-mono truncate",
                            f.active ? "text-foreground/90" : "text-muted-foreground/50"
                          )}>
                            {fileName}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-border">
          <button
            onClick={onClose}
            className="w-full py-2 bg-accent/10 text-accent hover:bg-accent/20 rounded-xl text-sm font-medium transition-colors"
          >
            Listo — {activeCount} archivos activos
          </button>
        </div>
      </div>
    </div>
  );
}
