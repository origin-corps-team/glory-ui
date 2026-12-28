# Glory UI

Glory UI is the chat app for Transformers-Fusion: a web interface for glory-server, built with SvelteKit on [Glory UI](../../lib/glory-ui/README.md) (`@origin-corps-team/glory-ui`), the design system in `lib/glory-ui`. glory-server embeds it, and `npx @origin-corps-team/chat-glory` runs it anywhere.

It works with a glory-server in either mode: **MODEL** (one model) or **ROUTER** (many models, loaded and unloaded on demand).

## Contents

- [Run it with npx](#run-it-with-npx)
- [Self-hosting](#self-hosting)
- [Features](#features)
- [Development](#development)
- [Architecture](#architecture)
- [Build and embedding](#build-and-embedding)
- [Publishing to npm](#publishing-to-npm)

## Run it with npx

Glory UI is published to npm as [`@origin-corps-team/chat-glory`](https://www.npmjs.com/package/@origin-corps-team/chat-glory), with [`@origin-corps-team/chat-glory-cli`](https://www.npmjs.com/package/@origin-corps-team/chat-glory-cli) as its short `glory-ui` command. It serves the prebuilt app as static files on localhost, or writes them to a folder for any static file server (see [Self-hosting](#self-hosting)); it brings no server and no models of its own. It needs Node.js 20 or later.

```bash
npx @origin-corps-team/chat-glory                              # serve it on http://127.0.0.1:3000 for glory-server on :9931
npx @origin-corps-team/chat-glory --server http://localhost:8080 # for a glory-server elsewhere
npx glory-ui --host 0.0.0.0 --no-open                    # the short command, reachable from other devices
npx glory-ui build                                       # write the static app to ./chat-glory-app instead
```

| Flag                              | Default     | What it does                                                                                |
| --------------------------------- | ----------- | ------------------------------------------------------------------------------------------- |
| `--server <url>`                  | `:9931`     | The glory-server the app talks to, e.g. `http://localhost:8080`; also for `build`           |
| `--port <n>`                      | `3000`      | Fixed, so the origin, and the chats the browser stores under it, stay the same between runs |
| `--host <addr>`                   | `127.0.0.1` | `0.0.0.0` to open it to the LAN                                                             |
| `--open` / `--no-open`            | open        | Opens the default browser once it listens                                                   |
| `-v`, `--version`, `-h`, `--help` |             | As usual                                                                                    |

The bare command is the documented form; `start` is accepted as an alias for it. `build` takes `--out <dir>` (default `./chat-glory-app`) and `--force`, which lets it write into a folder that is not empty.

How it works: the CLI only serves the files of `dist`, with glory-server's headers for the UI (`index.html` cross-origin isolated, the PWA files revalidated, hashed assets cached for good), and forwards nothing. The browser talks to the glory-server named with `--server` directly, so glory-server's own rules apply: start it with `--cors-origins http://127.0.0.1:3000` (the address you open) when it restricts origins, as it does with tools or MCP enabled, and with `--api-key` when it is reachable from the LAN. An `http://` page like this one can reach a plain `http://` glory-server on the LAN, which an `https://` page cannot.

## Self-hosting

The app is static and uses relative paths and a hash router, so any static host can serve it at any path. `npx @origin-corps-team/chat-glory build --out <dir>` writes the files (as does `npm run build` here, to `dist`); serve them with any static file server, for example `npx http-server chat-glory-app -p 3000`. Send the headers listed above with `index.html` and the PWA files, so the app behaves as it does under glory-server (see [Cross-origin isolation](#cross-origin-isolation)).

The app reaches the glory-server on its own origin by default (glory-server serves it with `--path`, or your reverse proxy puts the API next to the files). To host it apart from glory-server, name the server in `config.json`, the file next to `index.html`:

```json
{ "server": "http://localhost:8080" }
```

`npx glory-ui build --server <url>` writes that file, and `npx glory-ui` answers it without one, with `--server <url>` or else glory-server's default port on the host the page is opened from. The app reads it on every start, past its caches, so a host can change it without a new build. That glory-server needs `--cors-origins` for the app's address when it restricts origins.

## Features

- **Chat** - streaming replies, reasoning blocks, branching by edit or regenerate, tabs, search, import and export
- **Attachments** - images, PDFs (as text or as pages for vision models), audio and text files, by drag and drop or paste
- **Rendering** - Markdown (GFM), code highlighting, KaTeX math and Mermaid diagrams
- **Models** - in ROUTER mode, a selector and a models manager: load and unload, downloads, Discover from the Hugging Face Hub, favorites and hidden models
- **Tools** - built-in browser tools, glory-server's tools and MCP servers, each behind a permission prompt
- **Everywhere** - light and dark themes, phone layouts, installable as a PWA, keyboard shortcuts (`Ctrl/Cmd+K` search, `Shift+Ctrl/Cmd+O` new chat, `Ctrl/Cmd+B` sidebar, `Esc` stop the reply)

## Development

You need Node.js 20 or later and a glory-server to talk to.

```bash
cd apps/chat-glory
npm ci
npm run dev     # the app on http://localhost:5173, Storybook on http://localhost:6006
```

The dev server forwards the API (`/v1`, `/props`, `/models`, `/tools`, `/slots`, `/cors-proxy`) to glory-server on `http://localhost:9931`, or to `VITE_PUBLIC_SERVER_ORIGIN` when it is set.

| Command               | What it does                                                    |
| --------------------- | --------------------------------------------------------------- |
| `npm run build`       | The production build, in `dist/`                                |
| `npm run check`       | Type checking with svelte-check                                 |
| `npm run lint`        | Prettier and ESLint; `npm run format` fixes what they can       |
| `npm run test:unit`   | Unit tests (Vitest, `tests/unit`)                               |
| `npm run test:client` | Component tests in the browser (Vitest, `tests/client`)         |
| `npm run test:ui`     | Storybook stories run as tests (`tests/stories`)                |
| `npm run test:e2e`    | End-to-end tests (Playwright, `tests/e2e`), with a glory-server |
| `npm run storybook`   | Storybook on its own                                            |

Locally the browser tests run in your installed Google Chrome; CI uses Playwright's bundled Chromium.

## Architecture

Glory UI is the first app on Glory UI, and the reference for the line between library and app: **Glory UI draws and handles interaction, the app decides what happens.**

- **In Glory UI:** components, design tokens, fonts and surfaces, and the logic inside them (keyboard navigation, validation as you type, formatting a file size). Components take data in and report what the user did out.
- **In Glory UI:** talking to glory-server, storing conversations, the agentic loop and its tool permissions, MCP servers, managing models, settings.

The app imports the library as `@origin-corps-team/glory-ui/ui/<name>` and compiles its sources in its own build, with no install of the library (see `scripts/vite-plugin-glory-ui.ts`). Data flows one way, through these layers:

| Layer          | Lives in                  | What it holds                                                                                             |
| -------------- | ------------------------- | --------------------------------------------------------------------------------------------------------- |
| Routes         | `src/routes`              | `/`, `/chat/[id]`, `/models`, `/mcp-servers`, `/settings`, `/search`                                      |
| App components | `src/lib/components/app`  | Chat, navigation, models, MCP, settings and dialogs, grouped by area                                      |
| UI components  | `lib/glory-ui`               | shadcn-svelte on bits-ui, from Glory UI                                                                   |
| Voice          | `lib/voice`            | Microphone capture, transcription and dictation, from Transformers Voice (`@origin-corps-team/glory-voice`)               |
| Hugging Face   | `lib/huggingface`      | A Hugging Face account: sign-in and sharing conversations as agent traces (`@origin-corps-team/glory-huggingface`) |
| Hooks          | `src/lib/hooks`           | View logic between components and stores: scroll, drag and drop, pickers, keyboard                        |
| Stores         | `src/lib/stores`          | Application state as Svelte 5 runes: chat, conversations, the agentic loop, tools, models, settings       |
| Agentic loop   | `lib/harness`          | Transformers Harness: streams a turn, runs the tools the model called, repeats until it answers without one      |
| Services       | `src/lib/services`        | Stateless I/O: the glory-server API, IndexedDB, MCP, the Hugging Face Hub, the tool sandbox               |
| Storage + API  | the browser, glory-server | IndexedDB and localStorage; glory-server's `/v1`, `/props`, `/models`, `/tools`, `/slots`                 |

```mermaid
flowchart LR
    Routes --> Components["App components"]
    Components --> Hooks
    Components --> Stores
    Hooks --> Stores
    Stores --> Services
    Services --> DB[("IndexedDB, localStorage")]
    Services --> API["glory-server"]
    Components -. "imports" .-> UI["Glory UI"]
    Stores -. "reactive state" .-> Components
```

### Sending a message

```mermaid
sequenceDiagram
    participant User
    participant Stores
    participant DB as IndexedDB
    participant API as glory-server

    Note over Stores,API: on start
    Stores->>API: GET /props, then the model list
    User->>Stores: send a message
    opt ROUTER mode, model not loaded
        Stores->>API: POST /models/load, then poll GET /models
    end
    Stores->>DB: save the user message
    Stores->>API: POST /v1/chat/completions (stream)
    loop streaming
        API-->>Stores: SSE chunks, shown as they arrive
    end
    opt the model called tools
        Stores->>Stores: run them (after permission), send the results, stream again
    end
    Stores->>DB: save the assistant message
```

### Patterns worth knowing

- **Stores** hold state as Svelte 5 runes (`$state`, `$derived`); larger ones live in folders and compose focused sub-stores. **Services** are stateless and do all I/O.
- **Per-conversation state**: streaming, loading and abort controllers are kept per conversation, so several chats can stream at once.
- **Messages form a tree**: each message knows its parent and children, and a conversation points at the branch tip it shows, so editing or regenerating branches without losing history.
- **Server role**: one codebase serves MODEL and ROUTER mode; `serverStore` reads the role from `/props`, and ROUTER-only UI shows only there.
- **Modalities**: attachments a model cannot read (images for a text-only model, say) are refused before sending, from the model's `/props`.
- **Storage**: conversations and messages in IndexedDB (Dexie), settings and model preferences in localStorage, server state and Hub details in memory only.

### Cross-origin isolation

glory-server serves the UI with `Cross-Origin-Embedder-Policy: require-corp` and `Cross-Origin-Opener-Policy: same-origin`, so every cross-origin asset needs the other origin's consent. Hugging Face Hub avatars and metadata are requested in CORS mode, which the Hub allows. MCP server icons and search-result favicons go through glory-server's `/cors-proxy` when it runs with `--ui-mcp-proxy`, and fall back to a bundled icon otherwise.

## Build and embedding

`npm run build` generates the PWA icons, bundles the app with Vite and writes it to `dist/` (or to `TRANSFORMERS_UI_OUT_DIR`) as static files: `index.html`, one JS and one CSS bundle under `_app/`, the service worker, the web manifest and `build.json` with the version (`TRANSFORMERS_BUILD_NUMBER`, `b0000` locally). Paths are relative and routing uses the URL hash, so `dist` works from any path.

glory-server embeds it: when glory-server is built, `scripts/ui-assets.cmake` takes `apps/chat-glory/dist` if it exists, runs `npm run build` if `TRANSFORMERS_BUILD_UI` is on, or downloads the release's prebuilt `dist.tar.gz` from Hugging Face, and compiles every file into the binary. The same `dist` is what `npx @origin-corps-team/chat-glory` serves.

**Plain chat and agent mode.** Glory UI is a plain chat, a message and its reply with reasoning when the model gives it, unless glory-server offers the agentic features: its built-in tools or its proxy, which `glory-server --agent` turns on together. `glory-server --ui-agent` turns agent mode on with neither: the model gets only the tools that run in the browser, and MCP servers the browser reaches itself. The app reads this from `/props` and `/tools`. With them it adds glory-server's tools, the working folder and the Agent settings. A plain chat still runs the agentic loop for the tools that run in the browser, and for the MCP servers' while Enable MCP is on, with the tools menu and the Tools settings for them. Tool calls in earlier conversations still display.

**Chat-only build.** `VITE_PUBLIC_AGENTIC=false npm run build` builds an app that is a plain chat for every server, and `npm run dev:chat-only` runs the dev server the same way. Transformers Harness's loop is left out of its bundle.

**Sharing to Hugging Face.** Sharing a conversation to a Hugging Face dataset, and the sign-in it needs, is in the builds we release: the prebuilt UI glory-server downloads, the glory-server Docker images and the npm package. A build of your own leaves it out unless you ask for it: `npm run build` bundles an app without `@origin-corps-team/glory-huggingface`, whose sign-in, upload and dialogs are then not in it, and the app offers no sharing; `VITE_PUBLIC_HUGGING_FACE=true npm run build` bundles one with it. The dev server, the tests and Storybook have it. To embed a UI with it that glory-server builds from source (`-DTRANSFORMERS_BUILD_UI=ON`), configure with `-DTRANSFORMERS_UI_HUGGING_FACE=ON`; it builds again when the option changes, and the default prebuilt UI has the sharing whatever the option. A Docker image takes `--build-arg VITE_PUBLIC_HUGGING_FACE=true`. A `dist/` you put in `apps/chat-glory` is embedded as it is.

```text
apps/chat-glory/
├── src/
│   ├── lib/              # components, hooks, stores, services, types, utils, constants, enums
│   ├── routes/           # SvelteKit routes
│   └── service-worker/   # the PWA's service worker
├── bin/, cli/            # the chat-glory-app command and its server
├── alias/                # the chat-glory-cli npm package, its short command
├── scripts/              # Vite plugins and build scripts
├── static/               # static assets
└── tests/                # unit, client and end-to-end tests, and the Storybook stories
```

## Publishing to npm

Two packages go out with the same version: `@origin-corps-team/chat-glory`, which carries the app and the CLI, and `@origin-corps-team/chat-glory-cli` (in `alias/`), which depends on it and only forwards to its CLI so that `npx glory-ui` works. A unit test (`tests/unit/cli.test.ts`) fails when their versions drift apart.

The version is set by hand and CI publishes it, as for `@origin-corps-team/glory-ui` (see [Releases](../../README.md#releases)). To release, bump the version in the PR that should ship it:

```bash
cd apps/chat-glory
npm version <version> --no-git-tag-version
# then set the same version, and the same @origin-corps-team/chat-glory dependency, in alias/package.json
```

Once that reaches `master`, [`ui-chat-publish.yml`](../../../.github/workflows/ui-chat-publish.yml) builds `dist`, checks that the package holds `dist/index.html` and no source maps, and publishes both packages with npm trusted publishing. A version npm already has publishes nothing, and a PR that changes the packages gets a dry run.

To try a package before it is published:

```bash
npm run build
npm pack
npx ./origin-corps-team-chat-glory-app-<version>.tgz
```

Build right before packing: the package carries whatever is in `dist`, and this folder's `.npmrc` sets `ignore-scripts`, so npm runs no lifecycle script such as `prepack` that could build it for you.

## Related documentation

- [transformers server](../../../tools/server/README.md)
- [Multimodal input](../../../docs/multimodal.md)
- [Function calling](../../../docs/function-calling.md)
- [`DESIGN.md`](DESIGN.md), the design rules, and [`AGENTS.md`](AGENTS.md), the conventions for agents
