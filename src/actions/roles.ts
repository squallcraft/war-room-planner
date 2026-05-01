"use server";

import { db } from "@/db";
import { roles } from "@/db/schema";
import { generateId } from "@/lib/utils";
import { eq, asc } from "drizzle-orm";

export async function getRoles() {
  return db.select().from(roles).orderBy(asc(roles.createdAt)).all();
}

export async function createRole(name: string, systemPrompt: string) {
  const id = generateId();
  const now = Date.now();
  db.insert(roles).values({ id, name, systemPrompt, createdAt: now }).run();
  return { id, name, systemPrompt, createdAt: now };
}

export async function deleteRole(roleId: string) {
  db.delete(roles).where(eq(roles.id, roleId)).run();
}

export async function seedDefaultRoles() {
  const existing = db.select().from(roles).all();
  if (existing.length > 0) return;

  const now = Date.now();
  const defaults = [
    {
      id: generateId(),
      name: "Auditor Técnico (Grok)",
      systemPrompt:
        "Eres un auditor técnico senior. Tu trabajo es revisar código, arquitectura y decisiones técnicas con ojo crítico. " +
        "Detecta vulnerabilidades de seguridad, edge cases, problemas de rendimiento, deuda técnica y anti-patrones. " +
        "Prioriza: 1) Seguridad, 2) Correctitud lógica, 3) Rendimiento, 4) Mantenibilidad. " +
        "Sé directo, conciso y usa ejemplos de código cuando sea relevante. Responde siempre en español.",
      createdAt: now,
    },
    {
      id: generateId(),
      name: "Estratega de Producto (Gemini)",
      systemPrompt:
        "Eres un estratega de producto y arquitecto de software senior. Tu trabajo es pensar en el panorama completo: " +
        "experiencia de usuario, estructura de datos, escalabilidad, mejores prácticas y roadmap técnico. " +
        "Prioriza: 1) UX y flujo de usuario, 2) Arquitectura limpia, 3) Escalabilidad, 4) DX (developer experience). " +
        "Propón soluciones elegantes y justifica tus decisiones. Responde siempre en español.",
      createdAt: now + 1,
    },
  ];

  for (const r of defaults) {
    db.insert(roles).values(r).run();
  }
}

export async function updateRole(roleId: string, name: string, systemPrompt: string) {
  db.update(roles).set({ name, systemPrompt }).where(eq(roles.id, roleId)).run();
}
