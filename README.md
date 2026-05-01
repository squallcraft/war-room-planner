# Planner — War Room

Multi-agent strategic debate interface. Interact with Grok and Gemini in a unified chat before passing conclusions to your coding workflow.

## Quick Start

```bash
cd planner

# 1. Configure API keys
# Edit .env.local with your keys:
#   GROK_API_KEY=xai-...
#   GEMINI_API_KEY=AI...

# 2. Run dev server
npm run dev

# 3. Open http://localhost:3000
```

## Commands

| Command    | Target       |
|------------|------------- |
| `@grok`    | Only Grok    |
| `@gemini`  | Only Gemini  |
| `@todos`   | Both (parallel) |
| *(none)*   | Both (parallel) |

## Architecture

```
src/
├── actions/        # Server Actions (chat, roles, export)
├── app/            # Next.js App Router pages
├── components/
│   ├── chat/       # ChatArea, ChatInput, MessageCard
│   ├── sidebar/    # Sidebar, RoleManager, ExportPanel
│   └── ui/         # TokenBar
├── db/             # Drizzle ORM schema + SQLite init
├── lib/            # Agents router, utils
└── types/          # TypeScript interfaces
```

## Stack

- **Next.js 16** (App Router + Server Actions)
- **Tailwind CSS v4** (dark war-room theme)
- **SQLite** via better-sqlite3 + Drizzle ORM
- **Grok API** (xAI) + **Gemini API** (Google)
