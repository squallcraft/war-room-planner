"use client";

import { useState } from "react";
import { Plus, Trash2, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AgentRole } from "@/types";

interface RoleManagerProps {
  roles: AgentRole[];
  activeRoleId: string | null;
  onSelectRole: (id: string | null) => void;
  onCreateRole: (name: string, prompt: string) => void;
  onDeleteRole: (id: string) => void;
}

export function RoleManager({
  roles,
  activeRoleId,
  onSelectRole,
  onCreateRole,
  onDeleteRole,
}: RoleManagerProps) {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [prompt, setPrompt] = useState("");

  const handleCreate = () => {
    if (!name.trim() || !prompt.trim()) return;
    onCreateRole(name.trim(), prompt.trim());
    setName("");
    setPrompt("");
    setShowForm(false);
  };

  return (
    <div className="space-y-1 pb-2">
      {/* None option */}
      <button
        onClick={() => onSelectRole(null)}
        className={cn(
          "w-full text-left px-3 py-2 rounded-lg text-sm transition-colors",
          activeRoleId === null ? "bg-muted border border-border" : "hover:bg-muted/50"
        )}
      >
        <span className="text-muted-foreground italic">Sin rol</span>
      </button>

      {roles.map((r) => (
        <div
          key={r.id}
          className={cn(
            "group flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors",
            r.id === activeRoleId ? "bg-muted border border-border" : "hover:bg-muted/50"
          )}
          onClick={() => onSelectRole(r.id)}
        >
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{r.name}</p>
            <p className="text-[10px] text-muted-foreground truncate">{r.systemPrompt}</p>
          </div>
          {r.id === activeRoleId && <Check className="w-3 h-3 text-accent shrink-0" />}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDeleteRole(r.id);
            }}
            className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive transition-all"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      ))}

      {showForm ? (
        <div className="space-y-2 p-3 bg-muted rounded-lg border border-border">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nombre del rol"
            className="w-full bg-background border border-border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-accent/50"
          />
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="System prompt..."
            rows={3}
            className="w-full bg-background border border-border rounded-lg px-3 py-1.5 text-sm resize-none focus:outline-none focus:ring-1 focus:ring-accent/50"
          />
          <div className="flex gap-2">
            <button
              onClick={handleCreate}
              className="flex-1 px-3 py-1.5 rounded-lg bg-accent text-background text-xs font-medium hover:bg-accent/90 transition-colors"
            >
              Crear
            </button>
            <button
              onClick={() => setShowForm(false)}
              className="px-3 py-1.5 rounded-lg bg-muted border border-border text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setShowForm(true)}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
        >
          <Plus className="w-3 h-3" />
          Nuevo rol
        </button>
      )}
    </div>
  );
}
