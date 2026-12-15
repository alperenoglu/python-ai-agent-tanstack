# mini-claude-code — web UI

A ChatGPT-style web interface for the mini coding agent. This folder is a
self-contained Next.js app; nothing outside it is required or modified.

It runs the same agent loop as `../agent.ts` (TanStack AI SDK + OpenAI), with
the same four tools — `list_files`, `read_file`, `write_file`, `run_command` —
except `run_command` approval happens in the browser instead of a terminal
`[y/N]` prompt, and replies stream over SSE.

## Run

```bash
cd web
npm install
export OPENAI_API_KEY=sk-...   # same key the terminal agent uses
npm run dev
```

Open http://localhost:3000.

## Features

- Dark chat UI: sidebar with New chat and a **Recents** list of previous
  conversations (persisted to `web/.data/conversations.json`, so they survive
  dev-server restarts). Clicking a recent reopens its transcript; hovering one
  shows a "..." menu to rename or delete it.
- New chats land on the "Ready when you are." screen with the pill composer.
- Replies render as Markdown: headings, inline code chips, and fenced code
  blocks with `</> lang` headers and copy buttons. User messages are blue
  bubbles on the right.
- Tool activity (`list_files({...})`, …) is shown as compact rows above the
  reply, mirroring the terminal agent's ` tool: ...` lines.
- `run_command` pauses the turn with an Approve/Deny card in the chat;
  commands run in the repo root (`AGENT_ROOT`, override with the env var),
  time out after 120 s, and auto-decline after 120 s of no answer.

## Structure

| Path | What it is |
| --- | --- |
| `lib/agent.ts` | Web port of `../agent.ts`: tools, approval registry, `runAgentTurn` |
| `lib/store.ts` | File-backed conversation store (Recents) |
| `app/api/chat/route.ts` | `POST /api/chat` — one agent turn streamed as SSE |
| `app/api/chat/approval/route.ts` | `POST /api/chat/approval` — answers run_command approvals |
| `app/api/conversations/*` | List / fetch conversations |
| `components/` | Sidebar, composer, chat view, markdown + code blocks |
