export type AgentTarget = "grok" | "gemini" | "all";

export interface ChatMessage {
  id: string;
  sessionId: string;
  role: "user" | "assistant";
  content: string;
  agent: AgentTarget | null;
  timestamp: number;
  tokenCount: number;
}

export interface Session {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  repoPath?: string | null;
  repoSummary?: string | null;
  ignoredPaths?: string | null;
  parentSessionId?: string | null;
  inheritRepos?: boolean | null;
  inheritHistory?: boolean | null;
}

export interface RepoFile {
  path: string;
  content: string;
  size: number;
}

export interface RepoContext {
  repoName: string;
  files: RepoFile[];
  totalFiles: number;
  totalSize: number;
}

export interface AgentRole {
  id: string;
  name: string;
  systemPrompt: string;
  createdAt: number;
}

export interface AgentResponse {
  agent: "grok" | "gemini";
  content: string;
  tokenCount: number;
  error?: string;
}

export interface TokenUsage {
  used: number;
  limit: number;
  percentage: number;
  status: "green" | "yellow" | "red" | "god";
  godMode?: boolean;
  estimatedM?: number;
}

export interface ParsedInput {
  target: AgentTarget;
  message: string;
}

export interface GodModeContext {
  parentTitle: string;
  repos: string;
  history: string;
  totalTokens: number;
}
