"use client";

import { useState, useRef, useCallback } from "react";
import { Send, Loader2, Zap, Brain } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TokenUsage } from "@/types";

interface ChatInputProps {
  onSend: (message: string, reasoningMode: boolean) => void;
  isLoading: boolean;
  tokenUsage: TokenUsage;
}

const tokenColor = {
  green: "text-emerald-400",
  yellow: "text-yellow-400",
  red: "text-red-400",
  god: "text-grok",
} as const;

const dotColor = {
  green: "bg-emerald-400",
  yellow: "bg-yellow-400",
  red: "bg-red-400",
  god: "bg-grok",
} as const;

export function ChatInput({ onSend, isLoading, tokenUsage }: ChatInputProps) {
  const [input, setInput] = useState("");
  const [reasoningMode, setReasoningMode] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = useCallback(() => {
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    onSend(trimmed, reasoningMode);
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
  }, [input, isLoading, onSend, reasoningMode]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSubmit(); }
  };

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    const el = e.target;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 200) + "px";
  };

  const detectHint = () => {
    const lower = input.trimStart().toLowerCase();
    if (lower.startsWith("@grok")) return { label: "GROK", color: "text-grok" };
    if (lower.startsWith("@gemini")) return { label: "GEMINI", color: "text-gemini" };
    if (lower.startsWith("@todos") || lower.startsWith("@all"))
      return { label: "TODOS", color: "text-accent" };
    return null;
  };

  const hint = detectHint();
  const isGodMode = tokenUsage.godMode;
  const statusKey = isGodMode ? "god" : tokenUsage.status;

  return (
    <div className="border-t border-border bg-card px-3 md:px-4 py-3 pb-safe">
      <div className="max-w-4xl mx-auto space-y-2">

        {/* Reasoning mode banner */}
        {reasoningMode && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-purple-500/10 border border-purple-500/30">
            <Brain className="w-3.5 h-3.5 text-purple-400 shrink-0" />
            <span className="text-[11px] font-mono text-purple-300 flex-1">
              <span className="font-bold">MODO RAZONAMIENTO</span>
              {" — "}Grok 4 + Gemini 2.5 Pro. Puede tardar 3–10 min. La conexión se mantiene activa.
            </span>
            <button
              onClick={() => setReasoningMode(false)}
              className="text-[10px] font-mono text-purple-400/60 hover:text-purple-400 transition-colors"
            >
              desactivar
            </button>
          </div>
        )}

        <div className="flex items-end gap-2">
          <div className="flex-1 relative">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={handleInput}
              onKeyDown={handleKeyDown}
              placeholder="Escribe tu mensaje... (@grok, @gemini, @todos)"
              rows={1}
              disabled={isLoading}
              className={cn(
                "w-full resize-none bg-muted border rounded-xl px-4 py-3 pr-16",
                "text-base md:text-sm text-foreground placeholder:text-muted-foreground",
                "focus:outline-none focus:ring-1 transition-all disabled:opacity-50 font-mono",
                reasoningMode
                  ? "border-purple-500/40 focus:ring-purple-500/40"
                  : isGodMode
                    ? "border-grok/40 focus:ring-grok/40"
                    : "border-border focus:ring-accent/50"
              )}
            />
            {hint && (
              <span className={cn("absolute right-14 bottom-3.5 text-[10px] font-mono font-bold uppercase", hint.color)}>
                {hint.label}
              </span>
            )}
          </div>

          {/* Reasoning toggle */}
          <button
            onClick={() => setReasoningMode((v) => !v)}
            disabled={isLoading}
            title={reasoningMode ? "Desactivar modo razonamiento" : "Activar modo razonamiento (Grok 4 + Gemini 2.5 Pro)"}
            className={cn(
              "p-3.5 md:p-3 rounded-xl transition-all shrink-0",
              reasoningMode
                ? "bg-purple-500 text-white hover:bg-purple-600"
                : "bg-muted text-muted-foreground hover:text-purple-400 hover:bg-purple-500/10",
              "disabled:opacity-30 disabled:cursor-not-allowed focus:outline-none"
            )}
          >
            <Brain className="w-5 h-5 md:w-4 md:h-4" />
          </button>

          {/* Send */}
          <button
            onClick={handleSubmit}
            disabled={!input.trim() || isLoading}
            className={cn(
              "p-3.5 md:p-3 rounded-xl transition-all shrink-0",
              reasoningMode
                ? "bg-purple-500 text-white active:bg-purple-600 hover:bg-purple-600"
                : isGodMode
                  ? "bg-grok text-background active:bg-grok/80 hover:bg-grok/90"
                  : "bg-accent text-background active:bg-accent/80 hover:bg-accent/90",
              "disabled:opacity-30 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-accent/50"
            )}
          >
            {isLoading ? (
              <Loader2 className="w-5 h-5 md:w-4 md:h-4 animate-spin" />
            ) : reasoningMode ? (
              <Brain className="w-5 h-5 md:w-4 md:h-4" />
            ) : isGodMode ? (
              <Zap className="w-5 h-5 md:w-4 md:h-4" />
            ) : (
              <Send className="w-5 h-5 md:w-4 md:h-4" />
            )}
          </button>
        </div>

        {/* Token counter */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <div className={cn("w-1.5 h-1.5 rounded-full", dotColor[statusKey])} />
            <span className={cn("text-[10px] font-mono tabular-nums", tokenColor[statusKey])}>
              {isGodMode && tokenUsage.estimatedM
                ? `~${tokenUsage.estimatedM.toFixed(2)}M tokens`
                : `${tokenUsage.used.toLocaleString()} tokens`}
            </span>
            {!isGodMode && (
              <div className="w-20 h-1 bg-muted rounded-full overflow-hidden">
                <div
                  className={cn("h-full rounded-full transition-all duration-500", dotColor[statusKey])}
                  style={{ width: `${Math.min(tokenUsage.percentage, 100)}%` }}
                />
              </div>
            )}
            {isGodMode && (
              <span className="text-[10px] font-mono font-bold text-grok uppercase tracking-wider animate-pulse">
                SIN LÍMITES
              </span>
            )}
            {reasoningMode && !isLoading && (
              <span className="text-[10px] font-mono font-bold text-purple-400 uppercase tracking-wider">
                RAZONAMIENTO
              </span>
            )}
          </div>
          {tokenUsage.status === "red" && !isGodMode && (
            <span className="text-[10px] font-mono text-red-400 animate-pulse">Cerca del límite</span>
          )}
          {isGodMode && tokenUsage.estimatedM && tokenUsage.estimatedM > 1.8 && (
            <span className="text-[10px] font-mono text-destructive animate-pulse font-bold">⚠ EXCEDE LÍMITE API</span>
          )}
        </div>
      </div>
    </div>
  );
}
