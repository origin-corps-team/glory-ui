# Code Glory

Code Glory is the code workspace of [Glory UI](../../README.md), built beside the chat app on the
same `lib/ui` design system. It is the chat app plus the panel Claude Code puts on the right:
**Changes, Files and Background tasks**, resizable from its left edge (half the screen by
default), and the full tool family so a model can read, edit and run inside the conversation.

## What it adds over the chat app

- **Right-side workspace panel** (`src/lib/components/app/workspace/WorkspaceTabs.svelte`):
  - *Files* lists the conversation's working directory through the engine's `file_glob_search`;
    clicking a file opens it in a viewer (content read through `read_file`, syntax highlighted,
    with line and byte counts).
  - *Changes* lists the working directory's uncommitted files from `git status`; clicking one
    opens its unified diff (`git diff HEAD`, or the file itself for an untracked one).
  - *Background tasks* shows the conversation's running tasks (the `background_task` tool).
- **The full tool family**: read/write/edit, glob/grep, shell, background tasks, get_info (from
  fusion-server) plus `web_fetch`, `web_search`, `spawn_subagent`, `todo_write` and
  `notebook_edit` on the app side.
- **`/` menu with two categories**: **Commands** (the built-in slash commands) and **Skills**
  (every unique skill installed on the build machine — Claude Code built-ins, the device skills,
  the code submodule's payloads — generated into `src/lib/constants/skills-catalog.ts`).

## Run it

```bash
../../install.sh             # or ../../install.ps1 on Windows: installs every package
npm run dev    # http://127.0.0.1:5181, proxying /api to http://localhost:9931
```

Point it at another server with `VITE_PUBLIC_SERVER_ORIGIN=http://host:port npm run dev`, and
build with `npm run build` for a static host or fusion-server.

It is published to npm as `@origin-corps/code`, with `@origin-corps/code-cli` as its short
`code` command: `npx @origin-corps/code` serves the prebuilt app on localhost, the same way the
chat app's CLI does. Every user-facing name is **Code Glory**, and the browser tab reads
**Code Glory**.
