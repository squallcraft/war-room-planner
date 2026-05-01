"use client";

import { FileCode, FileText, File, MousePointer2, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ExportPanelProps {
  onExport: (format: "cursorrules" | "claude" | "prompt") => void;
  hasSession: boolean;
  selectionMode: boolean;
  selectedCount: number;
  onToggleSelectionMode: () => void;
}

const formats = [
  {
    id: "cursorrules" as const,
    label: ".cursorrules",
    desc: "Para Cursor IDE",
    icon: FileCode,
  },
  {
    id: "claude" as const,
    label: "CLAUDE.md",
    desc: "Para Claude Code",
    icon: FileText,
  },
  {
    id: "prompt" as const,
    label: "prompt.txt",
    desc: "Texto plano",
    icon: File,
  },
];

export function ExportPanel({
  onExport,
  hasSession,
  selectionMode,
  selectedCount,
  onToggleSelectionMode,
}: ExportPanelProps) {
  return (
    <div className="space-y-1 pb-2">
      {/* Selection mode toggle */}
      <button
        onClick={onToggleSelectionMode}
        disabled={!hasSession}
        className={cn(
          "w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs transition-colors",
          selectionMode
            ? "bg-accent/15 text-accent border border-accent/30"
            : hasSession
              ? "hover:bg-muted/50 text-muted-foreground"
              : "opacity-40 cursor-not-allowed text-muted-foreground"
        )}
      >
        {selectionMode ? <X className="w-3.5 h-3.5" /> : <MousePointer2 className="w-3.5 h-3.5" />}
        {selectionMode
          ? `${selectedCount} mensajes seleccionados`
          : "Seleccionar mensajes"
        }
      </button>

      {selectionMode && selectedCount === 0 && (
        <p className="text-[10px] text-muted-foreground px-3 italic">
          Haz clic en los mensajes del chat para seleccionar. Si no seleccionas ninguno, se exportan todos.
        </p>
      )}

      {formats.map((f) => (
        <button
          key={f.id}
          onClick={() => onExport(f.id)}
          disabled={!hasSession}
          className={cn(
            "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors",
            hasSession
              ? "hover:bg-muted/50 text-foreground"
              : "opacity-40 cursor-not-allowed text-muted-foreground"
          )}
        >
          <f.icon className="w-4 h-4 text-accent shrink-0" />
          <div>
            <p className="text-sm font-mono">{f.label}</p>
            <p className="text-[10px] text-muted-foreground">{f.desc}</p>
          </div>
        </button>
      ))}
    </div>
  );
}
