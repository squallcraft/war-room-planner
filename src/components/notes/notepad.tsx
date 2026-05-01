"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { X, Plus, Trash2, StickyNote, Pin, Highlighter, ChevronDown, ChevronRight, Edit3 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Note } from "@/actions/notes";
import { saveFreeNote, updateNote, deleteNote } from "@/actions/notes";

const COLOR_CLASSES: Record<string, string> = {
  yellow:  "bg-yellow-400/20 border-yellow-400/40 text-yellow-200",
  green:   "bg-emerald-400/20 border-emerald-400/40 text-emerald-200",
  blue:    "bg-blue-400/20 border-blue-400/40 text-blue-200",
  red:     "bg-red-400/20 border-red-400/40 text-red-200",
  purple:  "bg-purple-400/20 border-purple-400/40 text-purple-200",
};

interface NotepadProps {
  sessionId: string | null;
  notes: Note[];
  onNotesChange: (notes: Note[]) => void;
  open: boolean;
  onClose: () => void;
}

export function Notepad({ sessionId, notes, onNotesChange, open, onClose }: NotepadProps) {
  const [newText, setNewText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [filter, setFilter] = useState<"all" | "pin" | "highlight" | "freetext">("all");
  const [pinsOpen, setPinsOpen] = useState(true);
  const [highlightsOpen, setHighlightsOpen] = useState(true);
  const [freetextOpen, setFreetextOpen] = useState(true);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pins = notes.filter((n) => n.type === "pin");
  const highlights = notes.filter((n) => n.type === "highlight");
  const freetexts = notes.filter((n) => n.type === "freetext");

  const filtered = filter === "all" ? notes : notes.filter((n) => n.type === filter);

  const handleAddNote = useCallback(async () => {
    if (!sessionId || !newText.trim()) return;
    const note = await saveFreeNote(sessionId, newText.trim());
    onNotesChange([...notes, note]);
    setNewText("");
  }, [sessionId, newText, notes, onNotesChange]);

  const handleStartEdit = (note: Note) => {
    setEditingId(note.id);
    setEditText(note.content);
  };

  const handleSaveEdit = useCallback(async () => {
    if (!editingId) return;
    await updateNote(editingId, editText);
    onNotesChange(notes.map((n) => n.id === editingId ? { ...n, content: editText, updatedAt: Date.now() } : n));
    setEditingId(null);
  }, [editingId, editText, notes, onNotesChange]);

  const handleDelete = useCallback(async (id: string) => {
    await deleteNote(id);
    onNotesChange(notes.filter((n) => n.id !== id));
  }, [notes, onNotesChange]);

  // Auto-save on edit change
  useEffect(() => {
    if (!editingId) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      updateNote(editingId, editText);
      onNotesChange(notes.map((n) => n.id === editingId ? { ...n, content: editText, updatedAt: Date.now() } : n));
    }, 1000);
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current); };
  }, [editText, editingId]);

  const NoteItem = ({ note }: { note: Note }) => (
    <div className={cn(
      "group rounded-xl border p-2.5 text-xs space-y-1.5 transition-colors",
      note.type === "highlight" && note.color
        ? COLOR_CLASSES[note.color] || "bg-yellow-400/20 border-yellow-400/40"
        : note.type === "pin"
          ? "bg-yellow-400/10 border-yellow-400/30"
          : "bg-muted/40 border-border/60"
    )}>
      <div className="flex items-start gap-1.5">
        <span className="shrink-0 mt-0.5 opacity-60 text-[10px]">
          {note.type === "pin" ? "📌" : note.type === "highlight" ? "🖊" : "📝"}
        </span>
        {editingId === note.id ? (
          <textarea
            autoFocus
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            onBlur={handleSaveEdit}
            onKeyDown={(e) => { if (e.key === "Escape") setEditingId(null); }}
            className="flex-1 bg-transparent resize-none text-xs leading-relaxed focus:outline-none min-h-[60px]"
          />
        ) : (
          <p
            className="flex-1 leading-relaxed whitespace-pre-wrap break-words cursor-text"
            onClick={() => handleStartEdit(note)}
          >
            {note.content}
          </p>
        )}
        <button
          onClick={() => handleDelete(note.id)}
          className="shrink-0 p-0.5 rounded opacity-0 group-hover:opacity-100 hover:text-destructive transition-all"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
    </div>
  );

  const Section = ({
    label, icon, items, open: sOpen, onToggle,
  }: {
    label: string; icon: React.ReactNode; items: Note[]; open: boolean; onToggle: () => void;
  }) => {
    if (items.length === 0) return null;
    return (
      <div>
        <button
          onClick={onToggle}
          className="flex items-center gap-1.5 w-full py-1 text-[10px] font-mono uppercase text-muted-foreground/70 hover:text-foreground/70 transition-colors"
        >
          {sOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
          {icon}
          {label} ({items.length})
        </button>
        {sOpen && (
          <div className="space-y-1.5 pl-1">
            {items.map((n) => <NoteItem key={n.id} note={n} />)}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Backdrop mobile */}
      <div
        className={cn(
          "fixed inset-0 z-40 bg-black/50 transition-opacity duration-300 md:hidden",
          open ? "opacity-100" : "opacity-0 pointer-events-none"
        )}
        onClick={onClose}
      />

      {/* Panel */}
      <div className={cn(
        "fixed top-0 right-0 h-full z-50 flex flex-col bg-card border-l border-border shadow-2xl transition-transform duration-300 ease-out",
        "w-[85vw] max-w-sm md:w-80",
        open ? "translate-x-0" : "translate-x-full"
      )}>
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border pt-safe">
          <div className="flex items-center gap-2">
            <StickyNote className="w-4 h-4 text-accent" />
            <span className="font-mono text-sm font-bold text-accent">NOTAS</span>
            <span className="text-[10px] font-mono text-muted-foreground">({notes.length})</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter tabs */}
        <div className="flex gap-1 px-3 py-2 border-b border-border">
          {(["all", "pin", "highlight", "freetext"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "flex-1 py-1 text-[10px] font-mono rounded-lg transition-colors",
                filter === f
                  ? "bg-accent/10 text-accent"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              )}
            >
              {f === "all" ? "Todos" : f === "pin" ? "📌 Pins" : f === "highlight" ? "🖊 Texts" : "📝 Notas"}
            </button>
          ))}
        </div>

        {/* Notes list */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
          {notes.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 gap-2 text-center">
              <StickyNote className="w-8 h-8 text-muted-foreground/30" />
              <p className="text-xs text-muted-foreground/50">Sin notas aún</p>
              <p className="text-[10px] text-muted-foreground/40">
                📌 Fija respuestas, selecciona texto o escribe apuntes abajo
              </p>
            </div>
          ) : filter === "all" ? (
            <>
              <Section label="Fijados" icon={<Pin className="w-3 h-3" />} items={pins} open={pinsOpen} onToggle={() => setPinsOpen(!pinsOpen)} />
              <Section label="Destacados" icon={<Highlighter className="w-3 h-3" />} items={highlights} open={highlightsOpen} onToggle={() => setHighlightsOpen(!highlightsOpen)} />
              <Section label="Apuntes" icon={<Edit3 className="w-3 h-3" />} items={freetexts} open={freetextOpen} onToggle={() => setFreetextOpen(!freetextOpen)} />
            </>
          ) : (
            <div className="space-y-1.5">
              {filtered.map((n) => <NoteItem key={n.id} note={n} />)}
            </div>
          )}
        </div>

        {/* New note input */}
        <div className="border-t border-border p-3 pb-safe space-y-2">
          <textarea
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) handleAddNote(); }}
            placeholder="Escribe un apunte... (⌘↵ para guardar)"
            disabled={!sessionId}
            rows={3}
            className="w-full bg-muted/50 border border-border rounded-xl px-3 py-2 text-xs placeholder:text-muted-foreground/40 focus:outline-none focus:border-accent/50 resize-none disabled:opacity-40"
          />
          <button
            onClick={handleAddNote}
            disabled={!sessionId || !newText.trim()}
            className="w-full flex items-center justify-center gap-1.5 py-2 bg-accent/10 text-accent hover:bg-accent/20 rounded-xl text-xs font-medium transition-colors disabled:opacity-40 disabled:pointer-events-none"
          >
            <Plus className="w-3.5 h-3.5" />
            Guardar apunte
          </button>
        </div>
      </div>
    </>
  );
}
