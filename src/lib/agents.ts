import type { RepoContext } from '@/types';

export const GROK_URL = 'https://api.x.ai/v1/chat/completions';
export const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

export const GROK_DEFAULT_PROMPT =
  'Eres Grok, un auditor técnico senior especializado en lógica de negocio, seguridad, rendimiento y calidad de código. Analiza con ojo crítico, detecta edge cases, vulnerabilidades y deuda técnica. Sé directo, conciso y práctico. Responde en español.';

export const GEMINI_DEFAULT_PROMPT =
  'Eres Gemini, un estratega de producto y arquitecto de software especializado en UX, estructura de datos, escalabilidad y mejores prácticas. Propón soluciones elegantes, piensa en el usuario final y en la mantenibilidad a largo plazo. Responde en español.';

export function buildRepoPrompt(raw: string, repoLabel?: string): string {
  const ctx: RepoContext = JSON.parse(raw);
  const name = repoLabel || ctx.repoName;
  let prompt = `\n\n${"─".repeat(50)}\n=== REPO: ${name} (${ctx.files.length} archivos) ===\n${"─".repeat(50)}\n\n`;
  for (const f of ctx.files) {
    prompt += `### ${f.path}\n\`\`\`\n${f.content}\n\`\`\`\n\n`;
  }
  return prompt;
}

export function buildMultiRepoPrompt(
  repos: { repoName: string; repoContext: string }[]
): string {
  if (repos.length === 0) return "";
  let block = `\n\n## Repositorios Cargados (${repos.length} repos — COMPLETOS SIN COMPRESIÓN)\n`;
  for (const repo of repos) {
    block += buildRepoPrompt(repo.repoContext, repo.repoName);
  }
  return block;
}

export function buildSystemPrompt(
  basePrompt: string,
  repos?: { repoName: string; repoContext: string }[],
  inheritedBlock?: string | null
): string {
  let prompt = basePrompt;
  if (inheritedBlock) prompt += `\n\n${inheritedBlock}`;
  if (repos && repos.length > 0) {
    prompt += `\n\nEl usuario ha cargado los siguientes repositorios para contexto. Úsalos para dar respuestas precisas:`;
    prompt += buildMultiRepoPrompt(repos);
  }
  return prompt;
}

export async function callGrok(
  messages: any[],
  systemPrompt: string,
  temperature = 0.7
) {
  const fullMessages = [
    { role: 'system', content: systemPrompt },
    ...messages,
  ];

  const response = await fetch(GROK_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.GROK_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.GROK_MODEL || 'grok-4-fast-reasoning',
      messages: fullMessages,
      temperature,
      max_tokens: 8192,
    }),
  });

  if (!response.ok) throw new Error(`Grok error: ${response.status}`);
  const data = await response.json();
  return {
    role: 'assistant',
    content: data.choices[0].message.content,
    agent: 'grok',
  };
}

export async function callGemini(
  messages: any[],
  systemPrompt: string,
  temperature = 0.7
) {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const url = `${GEMINI_URL}/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`;

  const contents = messages.map(msg => ({
    role: msg.role === 'user' ? 'user' : 'model',
    parts: [{ text: msg.content }],
  }));

  const fullContents = [
    { role: 'user', parts: [{ text: systemPrompt }] },
    ...contents,
  ];

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: fullContents,
      generationConfig: { temperature, maxOutputTokens: 8192 },
    }),
  });

  if (!response.ok) throw new Error(`Gemini error: ${response.status}`);
  const data = await response.json();
  return {
    role: 'assistant',
    content: data.candidates[0].content.parts[0].text,
    agent: 'gemini',
  };
}

export async function routeAgentRequest(
  input: string,
  history: any[],
  tags: ('grok' | 'gemini' | 'todos')[],
  roles: Record<string, string>,
  repos?: { repoName: string; repoContext: string }[],
  inheritedBlock?: string | null
) {
  const messages = [...history, { role: 'user', content: input }];
  const promises: Promise<any>[] = [];

  if (tags.includes('grok') || tags.includes('todos')) {
    const base = roles.grok || GROK_DEFAULT_PROMPT;
    const systemPrompt = buildSystemPrompt(base, repos, inheritedBlock);
    promises.push(
      callGrok(messages, systemPrompt).catch(err => ({
        agent: 'grok',
        content: `Error: ${err.message}`,
      }))
    );
  }

  if (tags.includes('gemini') || tags.includes('todos')) {
    const base = roles.gemini || GEMINI_DEFAULT_PROMPT;
    const systemPrompt = buildSystemPrompt(base, repos, inheritedBlock);
    promises.push(
      callGemini(messages, systemPrompt).catch(err => ({
        agent: 'gemini',
        content: `Error: ${err.message}`,
      }))
    );
  }

  const results = await Promise.allSettled(promises);
  return results
    .map(r => (r.status === 'fulfilled' ? r.value : null))
    .filter(Boolean);
}
