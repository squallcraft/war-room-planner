"use client";

import type { TokenUsage } from "@/types";
import { cn } from "@/lib/utils";

const statusColors = {
  green: "bg-success",
  yellow: "bg-warning",
  red: "bg-destructive",
  god: "bg-grok",
} as const;

const statusGlows = {
  green: "shadow-success/30",
  yellow: "shadow-warning/30",
  red: "shadow-destructive/30",
  god: "shadow-grok/30",
} as const;

export function TokenBar({ usage }: { usage: TokenUsage }) {
  return (
    <div className="flex items-center gap-3 px-4 py-2 bg-card border-t border-border">
      <span className="text-xs font-mono text-muted-foreground">TOKENS</span>
      <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-500 shadow-sm",
            statusColors[usage.status],
            statusGlows[usage.status]
          )}
          style={{ width: `${Math.min(usage.percentage, 100)}%` }}
        />
      </div>
      <span className="text-xs font-mono text-muted-foreground tabular-nums">
        {usage.used.toLocaleString()} / {usage.limit.toLocaleString()}
      </span>
    </div>
  );
}
