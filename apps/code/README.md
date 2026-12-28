# Code

Code is the code workspace of [Glory UI](../../README.md), built beside the chat app on the
same `lib/ui` design system. It is the chat app plus the panel Claude Code puts on the right:
**Changes, Files, Terminal, Side chat, Background tasks and Browser**, and the full tool family
so a model can read, edit, run and preview inside the conversation.

## What it adds over the chat app

- **Right-side workspace panel** (`src/lib/components/app/workspace/WorkspaceTabs.svelte`):
  - *Files* lists the conversation's working directory through the engine's `file_glob_search`.
  - *Changes* lists the same files for review beside the reply.
  - *Terminal* runs `exec_shell_command` in the working directory and shows live output.
  - *Side chat* opens a fresh conversation in a new tab beside the current one.
  - *Background tasks* shows the conversation's running tasks (the `background_task` tool).
  - *Browser* previews a URL in place.
- **The full tool family**: read/write/edit, glob/grep, shell, background tasks, get_info (from
  glory-server) plus `web_fetch`, `web_search`, `spawn_subagent`, `todo_write` and
  `notebook_edit` on the app side.
- **`/` menu with two categories**: **Commands** (the built-in slash commands) and **Skills**
  (every unique skill installed on the build machine — Claude Code built-ins, the device skills,
  the code submodule's payloads — generated into `src/lib/constants/skills-catalog.ts`).

## Run it

```bash
npm install
npm run dev    # http://127.0.0.1:5181, proxying /api to http://localhost:9931
```

Point it at another server with `VITE_PUBLIC_SERVER_ORIGIN=http://host:port npm run dev`, and
build with `npm run build` for a static host or glory-server.

Every user-facing name is **Code**; the browser tab still reads **Glory UI**, like the chat app.
