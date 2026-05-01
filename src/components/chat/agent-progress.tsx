"use client";

import { useEffect, useState } from "react";
import { Brain } from "lucide-react";
import { cn } from "@/lib/utils";

interface AgentProgressProps {
  isLoading: boolean;
  activeRepos: number;
  agents: ("grok" | "gemini")[];
  reasoningMode?: boolean;
}

export function AgentProgress({ isLoading, activeRepos, agents, reasoningMode }: AgentProgressProps) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!isLoading) { setElapsed(0); return; }
    const start = Date.now();
    const iv = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 500);
    return () => clearInterval(iv);
  }, [isLoading]);

  if (!isLoading) return null;

  const fmt = (s: number) => s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;

  // Progress estimation
  const baseSecs = reasoningMode ? 120 : 15;
  const repoSecs = reasoningMode ? 30 : 15;
  const estimated = baseSecs + activeRepos * repoSecs;
  const progress = Math.min(92, (elapsed / estimated) * 100);

  const phases = reasoningMode
    ? ["Iniciando razonamiento profundo...", "Analizando contexto...", "Razonando...", "Sintetizando respuesta...", "Finalizando..."]
    : ["Preparando contexto...", "Enviando a los agentes...", "Procesando...", "Generando respuesta...", "Finalizando..."];
  const phase = phases[Math.min(phases.length - 1, Math.floor(elapsed / (estimated / phases.length)))];

  const modelLabels: Record<string, string> = {
    grok: reasoningMode ? "Grok 4" : "Grok 3 Fast",
    gemini: reasoningMode ? "Gemini 2.5 Pro" : "Gemini 2.0 Flash",
  };

  return (
    <div className={cn(
      "px-4 py-3 border-b border-border backdrop-blur-sm",
      reasoningMode ? "bg-purple-500/5" : "bg-card/50"
    )}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2 flex-wrap">
          {reasoningMode && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-purple-500/15 text-purple-300 border border-purple-500/30">
              <Brain className="w-2.5 h-2.5" /> RAZONAMIENTO
            </span>
          )}
          {agents.map((agent) => (
            <span key={agent} className={cn(
              "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-medium",
              agent === "grok"
                ? "bg-orange-500/15 text-orange-400 border border-orange-500/30"
                : "bg-blue-500/15 text-blue-400 border border-blue-500/30"
            )}>
              <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
              {modelLabels[agent]}
            </span>
          ))}
          {activeRepos > 0 && (
            <span className="text-[10px] font-mono text-muted-foreground">
              {activeRepos} repo{activeRepos > 1 ? "s" : ""} en contexto
            </span>
          )}
        </div>
        <span className="text-[10px] font-mono text-muted-foreground tabular-nums shrink-0">
          {fmt(elapsed)}
          {reasoningMode && elapsed < 10 && (
            <span className="ml-1 text-purple-400/70">· puede tardar minutos</span>
          )}
        </span>
      </div>

      <div className="h-1 rounded-full bg-muted overflow-hidden">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-1000 ease-out",
            reasoningMode
              ? "bg-gradient-to-r from-purple-500 to-pink-500"
              : "bg-gradient-to-r from-orange-500 to-blue-500"
          )}
          style={{ width: `${progress}%` }}
        />
      </div>

      <p className="mt-1.5 text-[10px] text-muted-foreground font-mono">
        {phase}
      </p>
    </div>
  );
}
