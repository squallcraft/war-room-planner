"use client";

import { Zap } from "lucide-react";

interface GodModeBannerProps {
  parentTitle: string;
  estimatedTokens: number;
}

export function GodModeBanner({ parentTitle, estimatedTokens }: GodModeBannerProps) {
  const millions = (estimatedTokens / 1_000_000).toFixed(2);
  const isOverLimit = estimatedTokens > 1_800_000;

  return (
    <div className={`flex items-center gap-2 px-3 py-2 text-[11px] font-mono border-b ${
      isOverLimit
        ? "bg-destructive/10 border-destructive/30 text-destructive"
        : "bg-grok/10 border-grok/20 text-grok"
    }`}>
      <Zap className="w-3 h-3 shrink-0 animate-pulse" />
      <span className="flex-1 truncate">
        <strong>MODO DIOS ACTIVO</strong> — Heredando de &quot;{parentTitle}&quot; · ~{millions}M tokens · Código e historial completo se envían sin compresión
      </span>
      {isOverLimit && (
        <span className="shrink-0 font-bold">⚠ LÍMITE API</span>
      )}
    </div>
  );
}
