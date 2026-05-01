import { scryptSync, randomBytes, createHmac } from "crypto";

const AUTH_SECRET =
  process.env.AUTH_SECRET || "planner-war-room-change-this-in-production";

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  const attempt = scryptSync(password, salt, 64).toString("hex");
  return hash === attempt;
}

export function createAuthToken(userId: string): string {
  const payload = `${userId}.${Date.now()}`;
  const sig = createHmac("sha256", AUTH_SECRET).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function verifyAuthToken(token: string): string | null {
  const lastDot = token.lastIndexOf(".");
  if (lastDot === -1) return null;

  const payload = token.substring(0, lastDot);
  const sig = token.substring(lastDot + 1);

  const expected = createHmac("sha256", AUTH_SECRET)
    .update(payload)
    .digest("hex");
  if (sig !== expected) return null;

  const parts = payload.split(".");
  if (parts.length !== 2) return null;

  const timestamp = parseInt(parts[1]);
  if (Date.now() - timestamp > 7 * 24 * 60 * 60 * 1000) return null;

  return parts[0];
}
