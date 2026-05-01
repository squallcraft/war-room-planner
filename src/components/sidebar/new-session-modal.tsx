"use client";

import { useState } from "react";
import { X, Zap, GitBranch } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Session } from "@/types";

interface NewSessionModalProps {
  sessions: Session[];
  onConfirm: (
    title: string,
    parentSessionId: string | null,
    inheritRepos: boolean,
    inheritHistory: boolean
  ) => void;
  onCancel: () => void;
}

export function NewSessionModal({
  sessions,
  onConfirm,
  onCancel,
}: NewSessionModalProps) {
  const [title, setTitle] = useState("");
  const [parentId, setParentId] = useState<string | null>(null);
  const [inheritRepos, setInheritRepos] = useState(true);
  const [inheritHistory, setInheritHistory] = useState(true);

  const parentSession = sessions.find((s) => s.id === parentId);
  const godMode = !!parentId && (inheritRepos || inheritHistory);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center px-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onCancel}
      />

      {/* Modal */}
      <div className="relative z-10 w-full max-w-md bg-card border border-border rounded-2xl shadow-2xl p-5 space-y-4 animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-accent" />
            <h2 className="text-sm font-semibold">Nueva Sesión</h2>
          </div>
          <button
            onClick={onCancel}
            className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Title */}
        <div>
          <label className="text-[11px] font-mono uppercase text-muted-foreground block mb-1.5">
            Nombre de la sesión
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Nueva sesión"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                onConfirm(title, parentId, inheritRepos, inheritHistory);
              }
            }}
            className="w-full bg-muted border border-border rounded-xl px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-accent/50 focus:border-accent/50 transition-all"
          />
        </div>

        {/* Parent session */}
        <div>
          <label className="text-[11px] font-mono uppercase text-muted-foreground block mb-1.5">
            Heredar contexto de sesión anterior
          </label>
          <select
            value={parentId || ""}
            onChange={(e) => setParentId(e.target.value || null)}
            className="w-full bg-muted border border-border rounded-xl px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-accent/50 focus:border-accent/50 transition-all"
          >
            <option value="">— Sin herencia (sesión limpia) —</option>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </div>

        {/* Inherit checkboxes */}
        {parentId && (
          <div className="bg-muted/50 border border-border rounded-xl p-3 space-y-2.5">
            <p className="text-[11px] font-mono uppercase text-muted-foreground">
              ¿Qué heredar de &quot;{parentSession?.title}&quot;?
            </p>

            <label className="flex items-center gap-2.5 cursor-pointer group">
              <input
                type="checkbox"
                checked={inheritRepos}
                onChange={(e) => setInheritRepos(e.target.checked)}
                className="w-4 h-4 rounded accent-orange-500"
              />
              <span className="text-sm text-foreground group-hover:text-accent transition-colors">
                Repositorios cargados
              </span>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer group">
              <input
                type="checkbox"
                checked={inheritHistory}
                onChange={(e) => setInheritHistory(e.target.checked)}
                className="w-4 h-4 rounded accent-orange-500"
              />
              <span className="text-sm text-foreground group-hover:text-accent transition-colors">
                Historial completo de chat
              </span>
            </label>

            {!inheritRepos && !inheritHistory && (
              <p className="text-[10px] text-muted-foreground italic">
                Sin herencia seleccionada — sesión nueva limpia.
              </p>
            )}
          </div>
        )}

        {/* God Mode warning */}
        {godMode && (
          <div className="flex items-start gap-2 bg-grok/10 border border-grok/30 rounded-xl px-3 py-2.5">
            <Zap className="w-4 h-4 text-grok shrink-0 mt-0.5" />
            <div>
              <p className="text-[11px] font-mono font-bold text-grok uppercase">
                Modo Dios Activado
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                El contexto completo ({inheritRepos && inheritHistory ? "repos + historial" : inheritRepos ? "repos" : "historial"}) se enviará sin compresión.
                Los costos de API aplican según tokens reales.
              </p>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2 pt-1">
          <button
            onClick={onCancel}
            className="flex-1 px-4 py-2.5 rounded-xl border border-border text-sm text-muted-foreground hover:bg-muted transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={() => onConfirm(title, parentId, inheritRepos, inheritHistory)}
            className={cn(
              "flex-1 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-1.5",
              godMode
                ? "bg-grok text-background hover:bg-grok/90"
                : "bg-accent text-background hover:bg-accent/90"
            )}
          >
            {godMode && <Zap className="w-3.5 h-3.5" />}
            {godMode ? "Crear con Modo Dios" : "Crear sesión"}
          </button>
        </div>
      </div>
    </div>
  );
}
