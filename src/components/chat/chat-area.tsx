"use client";

import { useRef, useEffect } from "react";
import { MessageCard } from "./message-card";
import { MessageSquare } from "lucide-react";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  agent?: string | null;
  timestamp: number;
  isStreaming?: boolean;
}

interface ChatAreaProps {
  messages: Message[];
  selectionMode?: boolean;
  selectedIds?: Set<string>;
  pinnedIds?: Set<string>;
  onToggleSelect?: (id: string) => void;
  onPin?: (id: string, content: string) => void;
  onUnpin?: (id: string) => void;
  onHighlight?: (messageId: string, text: string, color: string) => void;
  onSaveAsNote?: (text: string) => void;
}

export function ChatArea({
  messages,
  selectionMode,
  selectedIds,
  pinnedIds,
  onToggleSelect,
  onPin,
  onUnpin,
  onHighlight,
  onSaveAsNote,
}: ChatAreaProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, messages[messages.length - 1]?.content]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center px-6">
        <div className="text-center space-y-4">
          <div className="w-14 h-14 md:w-16 md:h-16 mx-auto rounded-2xl bg-muted border border-border flex items-center justify-center">
            <MessageSquare className="w-7 h-7 md:w-8 md:h-8 text-muted-foreground" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground">War Room</h2>
            <p className="text-sm text-muted-foreground mt-1 max-w-sm md:max-w-md">
              Inicia un debate estratégico. Usa{" "}
              <code className="text-grok font-mono text-xs bg-grok/10 px-1.5 py-0.5 rounded">@grok</code>,{" "}
              <code className="text-gemini font-mono text-xs bg-gemini/10 px-1.5 py-0.5 rounded">@gemini</code>{" "}
              o{" "}
              <code className="text-accent font-mono text-xs bg-accent/10 px-1.5 py-0.5 rounded">@todos</code>{" "}
              para dirigir tu mensaje.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const grouped: Message[][] = [];
  let currentGroup: Message[] = [];

  for (const msg of messages) {
    if (msg.role === "user") {
      if (currentGroup.length > 0) grouped.push(currentGroup);
      currentGroup = [msg];
    } else {
      currentGroup.push(msg);
    }
  }
  if (currentGroup.length > 0) grouped.push(currentGroup);

  return (
    <div className="flex-1 overflow-y-auto px-3 md:px-4 py-4 md:py-6 overscroll-contain">
      <div className="max-w-4xl mx-auto space-y-4 md:space-y-6">
        {grouped.map((group, gi) => {
          const user = group.find((m) => m.role === "user");
          const agents = group.filter((m) => m.role === "assistant");

          return (
            <div key={gi} className="space-y-2 md:space-y-3">
              {user && (
                <MessageCard
                  {...user}
                  selectable={selectionMode}
                  selected={selectedIds?.has(user.id)}
                  onToggleSelect={onToggleSelect}
                />
              )}
              {agents.length > 1 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-3">
                  {agents.map((a) => (
                    <MessageCard
                      key={a.id}
                      {...a}
                      inGrid
                      selectable={selectionMode}
                      selected={selectedIds?.has(a.id)}
                      isPinned={pinnedIds?.has(a.id)}
                      onToggleSelect={onToggleSelect}
                      onPin={onPin}
                      onUnpin={onUnpin}
                      onHighlight={onHighlight}
                      onSaveAsNote={onSaveAsNote}
                    />
                  ))}
                </div>
              ) : (
                agents.map((a) => (
                  <MessageCard
                    key={a.id}
                    {...a}
                    selectable={selectionMode}
                    selected={selectedIds?.has(a.id)}
                    isPinned={pinnedIds?.has(a.id)}
                    onToggleSelect={onToggleSelect}
                    onPin={onPin}
                    onUnpin={onUnpin}
                    onHighlight={onHighlight}
                    onSaveAsNote={onSaveAsNote}
                  />
                ))
              )}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
