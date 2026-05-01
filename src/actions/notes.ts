"use server";

import { db } from "@/db";
import { notes } from "@/db/schema";
import { eq, asc, and } from "drizzle-orm";
import { generateId } from "@/lib/utils";

export type NoteType = "pin" | "freetext" | "highlight";
export type NoteColor = "yellow" | "green" | "blue" | "red" | "purple";

export interface Note {
  id: string;
  sessionId: string;
  type: NoteType;
  content: string;
  sourceMessageId: string | null;
  color: string | null;
  createdAt: number;
  updatedAt: number;
}

export async function getSessionNotes(sessionId: string): Promise<Note[]> {
  return db
    .select()
    .from(notes)
    .where(eq(notes.sessionId, sessionId))
    .orderBy(asc(notes.createdAt))
    .all() as Note[];
}

export async function pinMessage(
  sessionId: string,
  messageId: string,
  content: string
): Promise<Note> {
  const now = Date.now();
  const id = generateId();
  db.insert(notes).values({
    id, sessionId, type: "pin",
    content, sourceMessageId: messageId,
    color: "yellow", createdAt: now, updatedAt: now,
  }).run();
  return { id, sessionId, type: "pin", content, sourceMessageId: messageId, color: "yellow", createdAt: now, updatedAt: now };
}

export async function unpinMessage(messageId: string): Promise<void> {
  db.delete(notes)
    .where(and(eq(notes.sourceMessageId, messageId), eq(notes.type, "pin")))
    .run();
}

export async function saveHighlight(
  sessionId: string,
  messageId: string,
  text: string,
  color: NoteColor = "yellow"
): Promise<Note> {
  const now = Date.now();
  const id = generateId();
  db.insert(notes).values({
    id, sessionId, type: "highlight",
    content: text, sourceMessageId: messageId,
    color, createdAt: now, updatedAt: now,
  }).run();
  return { id, sessionId, type: "highlight", content: text, sourceMessageId: messageId, color, createdAt: now, updatedAt: now };
}

export async function saveFreeNote(sessionId: string, content: string): Promise<Note> {
  const now = Date.now();
  const id = generateId();
  db.insert(notes).values({
    id, sessionId, type: "freetext",
    content, sourceMessageId: null,
    color: null, createdAt: now, updatedAt: now,
  }).run();
  return { id, sessionId, type: "freetext", content, sourceMessageId: null, color: null, createdAt: now, updatedAt: now };
}

export async function updateNote(id: string, content: string): Promise<void> {
  db.update(notes)
    .set({ content, updatedAt: Date.now() })
    .where(eq(notes.id, id))
    .run();
}

export async function deleteNote(id: string): Promise<void> {
  db.delete(notes).where(eq(notes.id, id)).run();
}
