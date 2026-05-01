"use client";

import { useState, useRef, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { cn } from "@/lib/utils";
import { User, Zap, Sparkles, Copy, Check, Square, CheckSquare, Pin, PinOff, Highlighter, StickyNote } from "lucide-react";

const HIGHLIGHT_COLORS: { key: string; label: string; cls: string; bg: string }[] = [
  { key: "yellow", label: "Amarillo", cls: "bg-yellow-400/30 border-yellow-400/50", bg: "bg-yellow-400" },
  { key: "green",  label: "Verde",    cls: "bg-emerald-400/30 border-emerald-400/50", bg: "bg-emerald-400" },
  { key: "blue",   label: "Azul",     cls: "bg-blue-400/30 border-blue-400/50", bg: "bg-blue-400" },
  { key: "red",    label: "Rojo",     cls: "bg-red-400/30 border-red-400/50", bg: "bg-red-400" },
  { key: "purple", label: "Morado",   cls: "bg-purple-400/30 border-purple-400/50", bg: "bg-purple-400" },
];

interface MessageCardProps {
  id: string;
  role: "user" | "assistant";
  content: string;
  agent?: string | null;
  timestamp: number;
  inGrid?: boolean;
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: (id: string) => void;
  isStreaming?: boolean;
  isPinned?: boolean;
  onPin?: (id: string, content: string) => void;
  onUnpin?: (id: string) => void;
  onHighlight?: (messageId: string, text: string, color: string) => void;
  onSaveAsNote?: (text: string) => void;
}

interface SelectionToolbar {
  x: number;
  y: number;
  text: string;
}

export function MessageCard({
  id,
  role,
  content,
  agent,
  timestamp,
  inGrid,
  selectable,
  selected,
  onToggleSelect,
  isStreaming,
  isPinned,
  onPin,
  onUnpin,
  onHighlight,
  onSaveAsNote,
}: MessageCardProps) {
  const [copied, setCopied] = useState(false);
  const [pinned, setPinned] = useState(!!isPinned);
  const [toolbar, setToolbar] = useState<SelectionToolbar | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const isUser = role === "user";
  const isGrok = agent === "grok";

  const time = new Date(timestamp).toLocaleTimeString("es-MX", {
    hour: "2-digit",
    minute: "2-digit",
  });

  async function handleCopy() {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handlePin() {
    if (pinned) {
      setPinned(false);
      onUnpin?.(id);
    } else {
      setPinned(true);
      onPin?.(id, content);
    }
  }

  const handleMouseUp = useCallback(() => {
    if (isUser || isStreaming) return;
    const sel = window.getSelection();
    const text = sel?.toString().trim();
    if (!text || text.length < 5) { setToolbar(null); return; }

    const range = sel!.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    const containerRect = contentRef.current?.getBoundingClientRect();
    if (!containerRect) return;

    setToolbar({
      x: rect.left - containerRect.left + rect.width / 2,
      y: rect.top - containerRect.top - 8,
      text,
    });
  }, [isUser, isStreaming]);

  function dismissToolbar() {
    setToolbar(null);
    window.getSelection()?.removeAllRanges();
  }

  function handleHighlight(color: string) {
    if (!toolbar) return;
    onHighlight?.(id, toolbar.text, color);
    dismissToolbar();
  }

  function handleSaveAsNote() {
    if (!toolbar) return;
    onSaveAsNote?.(toolbar.text);
    dismissToolbar();
  }

  const selectCheckbox = selectable ? (
    <button
      onClick={(e) => { e.stopPropagation(); onToggleSelect?.(id); }}
      className={cn(
        "p-1 md:p-0.5 rounded transition-colors shrink-0",
        selected ? "text-accent" : "text-muted-foreground/40 active:text-muted-foreground md:hover:text-muted-foreground"
      )}
    >
      {selected ? <CheckSquare className="w-4 h-4 md:w-3.5 md:h-3.5" /> : <Square className="w-4 h-4 md:w-3.5 md:h-3.5" />}
    </button>
  ) : null;

  if (isUser) {
    return (
      <div className="flex justify-end items-start gap-2 animate-slide-up">
        {selectCheckbox}
        <div className="max-w-[90%] md:max-w-[75%] bg-muted border border-border rounded-2xl rounded-tr-sm px-3 md:px-4 py-3">
          <div className="flex items-center gap-2 mb-1">
            <User className="w-3.5 h-3.5 text-muted-foreground" />
            <span className="text-[10px] font-mono text-muted-foreground uppercase">Tú · {time}</span>
          </div>
          <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">{content}</p>
        </div>
      </div>
    );
  }

  const borderColor = isGrok ? "border-grok/30" : "border-gemini/30";
  const accentColor = isGrok ? "text-grok" : "text-gemini";
  const bgGlow = isGrok ? "bg-grok/5" : "bg-gemini/5";
  const label = isGrok ? "GROK" : "GEMINI";
  const Icon = isGrok ? Zap : Sparkles;

  return (
    <div className={cn(
      "group flex items-start gap-2 animate-slide-up",
      inGrid ? "justify-stretch" : "justify-start"
    )}>
      {selectCheckbox}
      <div className={cn(
        "border rounded-2xl rounded-tl-sm px-3 md:px-4 py-3 min-w-0 relative",
        inGrid ? "w-full" : "max-w-[95%] md:max-w-[85%]",
        borderColor, bgGlow,
        pinned && "ring-1 ring-yellow-400/40"
      )}>
        {/* Header */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 md:gap-2 min-w-0">
            <Icon className={cn("w-3.5 h-3.5 shrink-0", accentColor)} />
            <span className={cn("text-[10px] font-mono uppercase font-bold tracking-wider shrink-0", accentColor)}>
              {label}
            </span>
            <span className="text-[10px] font-mono text-muted-foreground shrink-0">· {time}</span>
            {isStreaming && (
              <span className="text-[10px] font-mono text-muted-foreground/60 animate-pulse truncate">
                escribiendo...
              </span>
            )}
            {pinned && (
              <span className="text-[9px] font-mono text-yellow-400/70 uppercase tracking-wider shrink-0">📌 fijado</span>
            )}
          </div>
          {!isStreaming && (
            <div className="flex items-center gap-0.5 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
              {/* Pin button */}
              <button
                onClick={handlePin}
                className={cn(
                  "p-1.5 md:p-1 rounded-md transition-all shrink-0",
                  pinned
                    ? "text-yellow-400 bg-yellow-400/10"
                    : "text-muted-foreground active:text-yellow-400 md:hover:text-yellow-400 active:bg-yellow-400/10 md:hover:bg-yellow-400/10"
                )}
                title={pinned ? "Desfijar" : "Fijar respuesta"}
              >
                {pinned ? <PinOff className="w-4 h-4 md:w-3.5 md:h-3.5" /> : <Pin className="w-4 h-4 md:w-3.5 md:h-3.5" />}
              </button>
              {/* Copy button */}
              <button
                onClick={handleCopy}
                className={cn(
                  "p-1.5 md:p-1 rounded-md transition-all duration-200 shrink-0",
                  "active:scale-90 active:bg-white/10 md:hover:bg-white/10",
                  copied ? "text-green-400" : "text-muted-foreground active:text-foreground md:hover:text-foreground"
                )}
                title={copied ? "Copiado" : "Copiar respuesta"}
              >
                {copied ? <Check className="w-4 h-4 md:w-3.5 md:h-3.5" /> : <Copy className="w-4 h-4 md:w-3.5 md:h-3.5" />}
              </button>
            </div>
          )}
        </div>

        {/* Content with selection toolbar */}
        <div
          ref={contentRef}
          className="relative text-sm leading-relaxed max-w-none overflow-hidden"
          onMouseUp={handleMouseUp}
        >
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            rehypePlugins={[rehypeHighlight]}
            components={{
              h1: (props) => <h1 className="text-lg font-bold mt-4 mb-2" {...props} />,
              h2: (props) => <h2 className="text-base font-semibold mt-3 mb-1.5" {...props} />,
              h3: (props) => <h3 className="text-sm font-semibold mt-2 mb-1" {...props} />,
              p: (props) => <p className="mb-2 last:mb-0 leading-relaxed" {...props} />,
              ul: (props) => <ul className="list-disc pl-4 mb-2 space-y-0.5" {...props} />,
              ol: (props) => <ol className="list-decimal pl-4 mb-2 space-y-0.5" {...props} />,
              li: (props) => <li className="text-sm leading-relaxed" {...props} />,
              strong: (props) => <strong className="font-semibold text-foreground" {...props} />,
              a: (props) => <a className="text-accent underline active:text-accent/80 md:hover:text-accent/80" target="_blank" rel="noopener noreferrer" {...props} />,
              blockquote: (props) => <blockquote className="border-l-2 border-accent/30 pl-3 my-2 text-muted-foreground italic" {...props} />,
              table: (props) => <div className="overflow-x-auto my-2 -mx-1"><table className="w-full text-xs border-collapse" {...props} /></div>,
              thead: (props) => <thead className="bg-muted/50" {...props} />,
              th: (props) => <th className="px-2 py-1.5 border border-border text-left font-medium" {...props} />,
              td: (props) => <td className="px-2 py-1.5 border border-border" {...props} />,
              hr: () => <hr className="my-4 border-border" />,
              pre: (props) => <pre className="bg-[#0d1117] rounded-lg p-3 overflow-x-auto my-2 border border-white/5 text-[13px] -mx-1 md:mx-0" {...props} />,
              code: ({ className, children, ...props }: any) => {
                if (className) {
                  return <code className={cn(className, "text-[13px] leading-relaxed")} {...props}>{children}</code>;
                }
                return <code className="bg-white/10 px-1.5 py-0.5 rounded text-[13px] font-mono text-accent/90 break-all" {...props}>{children}</code>;
              },
            }}
          >
            {content}
          </ReactMarkdown>
          {isStreaming && (
            <span className="inline-block w-1.5 h-4 bg-current animate-blink ml-0.5 align-text-bottom" />
          )}

          {/* Selection floating toolbar */}
          {toolbar && (
            <div
              className="absolute z-50 flex items-center gap-1 bg-card border border-border rounded-xl shadow-2xl px-2 py-1.5 -translate-x-1/2 -translate-y-full"
              style={{ left: toolbar.x, top: toolbar.y }}
              onMouseDown={(e) => e.preventDefault()}
            >
              {/* Color pickers */}
              {HIGHLIGHT_COLORS.map((c) => (
                <button
                  key={c.key}
                  onClick={() => handleHighlight(c.key)}
                  className={cn("w-4 h-4 rounded-full border-2 border-transparent hover:border-white/50 transition-all", c.bg)}
                  title={`Destacar ${c.label}`}
                />
              ))}
              <div className="w-px h-4 bg-border mx-0.5" />
              <button
                onClick={handleSaveAsNote}
                className="p-1 rounded-lg hover:bg-muted text-muted-foreground hover:text-accent transition-colors"
                title="Guardar como apunte"
              >
                <StickyNote className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={dismissToolbar}
                className="p-1 rounded-lg hover:bg-muted text-muted-foreground transition-colors text-[10px] font-mono"
                title="Cerrar"
              >
                ✕
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
