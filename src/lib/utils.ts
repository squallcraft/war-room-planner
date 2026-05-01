import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import type { TokenUsage } from "@/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function parseAgentTags(input: string): ('grok' | 'gemini' | 'todos')[] {
  const lower = input.toLowerCase().trim();
  const tags: ('grok' | 'gemini' | 'todos')[] = [];

  if (lower.includes('@grok')) tags.push('grok');
  if (lower.includes('@gemini')) tags.push('gemini');
  if (lower.includes('@todos')) tags.push('todos');

  if (tags.length === 0) tags.push('todos');

  return tags;
}

export function cleanMessage(input: string): string {
  return input
    .replace(/@grok|@gemini|@todos/gi, '')
    .trim();
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4) + 10;
}

export function getTokenUsage(messages: { content: string }[], limit = 128000): TokenUsage {
  const used = messages.reduce((sum, m) => sum + estimateTokens(m.content), 0);
  const percentage = Math.min((used / limit) * 100, 100);
  let status: TokenUsage["status"] = "green";
  if (percentage > 80) status = "red";
  else if (percentage > 50) status = "yellow";
  return { used, limit, percentage, status };
}
export function buildSlidingWindow(
  messages: { role: string; content: string }[],
  maxTokens = 100000
): { role: string; content: string }[] {
  const result: { role: string; content: string }[] = [];
  let tokenCount = 0;

  for (let i = messages.length - 1; i >= 0; i--) {
    const tokens = estimateTokens(messages[i].content);
    if (tokenCount + tokens > maxTokens) break;
    result.unshift(messages[i]);
    tokenCount += tokens;
  }

  return result;
}

export function generateId(): string {
  return crypto.randomUUID();
}

export function formatTimestamp(ts: number): string {
  return new Date(ts).toLocaleString("es-MX", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
