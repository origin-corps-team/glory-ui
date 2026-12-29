# Glory-UI

The UI of Transformers-Fusion: the packages in `lib` and the apps built on them.

```text
├── lib/
│   ├── ui/           @origin-corps/glory-ui: design tokens, fonts, surfaces and components
│   ├── voice/        @origin-corps/glory-voice: microphone capture, transcription and dictation
│   ├── harness/      @origin-corps/glory-harness: the agentic loop, headless
│   ├── demo/         @origin-corps/glory-demo: scripted demo videos for PRs and docs
│   └── huggingface/  @origin-corps/glory-huggingface: a Hugging Face account, and sharing to it
└── apps/
    ├── chat/         the chat app that glory-server serves
    └── code/         the code workspace: chat plus the resizable right-side
                      panel (changes, files, background tasks)
```

- [`lib/ui`](lib/ui/README.md) draws the parts and handles interaction, with no business logic. It is built with
  `@sveltejs/package` and published to npm as `@origin-corps/glory-ui`. Apps in this repo skip the package: they compile
  its sources as part of their own build, so they hold no copy of a component, a token or a font.
- [`lib/voice`](lib/voice/README.md) records the microphone and turns speech into text through glory-server, with no
  UI: Glory UI draws the voice parts. It is plain TypeScript built with `tsc`, plus a Svelte entry
  (`@origin-corps/glory-voice/svelte`). Apps in this repo compile its sources too. It is not published to npm yet.
- [`lib/harness`](lib/harness/README.md) is the agentic loop: plain TypeScript with no UI and no dependencies. An app
  gives it an inference client and tools, and reads its events.
- [`lib/demo`](lib/demo/README.md) records scripted demo videos of the apps for PRs and docs, and renders them on the
  Transformers brand. It is Node TypeScript that an app adds as a local `file:` dependency and imports by name, with the app's own
  Playwright; it is private, not published to npm.
- [`lib/huggingface`](lib/huggingface/README.md) gives an app a Hugging Face account: signing in from the browser,
  and sharing a conversation to a dataset as an agent trace, with the components for both. It knows no app; apps in
  this repo compile its sources too. It is not published yet.
- [`apps/chat`](apps/chat/README.md) talks to glory-server, stores conversations and runs the agentic loop through the
  harness. CMake builds it into glory-server (see `scripts/ui-assets.cmake`), and it is published to npm as
  `@origin-corps/chat-glory` (with `@origin-corps/chat-glory-cli` as its short `glory-ui` command), so `npx glory-ui` runs it against any glory-server.
- [`apps/code`](apps/code/README.md) is the code workspace: the chat app plus a resizable right-side panel
  (Changes, Files, Background tasks), with file read/preview and diffs wired to the working directory the
  conversation runs in. Published to npm as `@origin-corps/code` (with `@origin-corps/code-cli` as its short `code` command).

## Install and run

Install everything with one script — it runs `npm ci` in every package, in dependency order:

```bash
./install.sh                # Linux and macOS; --with-browsers adds Playwright Chromium, --apps-only skips lib/
.\install.ps1               # Windows (PowerShell); -WithBrowsers and -AppsOnly likewise
```

Then start an app from its folder:

```bash
cd apps/chat && npm run dev   # http://127.0.0.1:5180
cd apps/code && npm run dev   # http://127.0.0.1:5181
```

Each folder is also its own npm package with its own `package-lock.json`: `npm ci` in the one you work on is enough
for it. Building, checking and testing `apps/chat` needs no install in `lib/ui`, `lib/voice`, `lib/harness` or
`lib/demo` — both apps compile the library sources in their own build.

The split between library and app is not finished. The app takes its tokens, fonts, surfaces and base components
from `lib/ui`, but still has its own versions of what the library holds above those (ActionIcon, SearchInput, Logo,
SyntaxHighlightedCode and the Model UI), and `DESIGN.md`, `BRAND.md` and the full Storybook still sit beside the app.

## CI

`.github/workflows/ci.yml` builds, type-checks and unit-tests `lib/ui` and both apps on every push and pull request
to `main` or `master`. No run is ever cancelled: each run gets its own concurrency group, and a failing matrix leg
never stops its sibling. Browser tests (Playwright) stay local for now; the unit suites need no browser.

## Releases

The npm packages are versioned by hand, with semver, and published from this repo's release process:

| Package | Version in | Published by |
| --- | --- | --- |
| `@origin-corps/glory-ui` | `lib/ui/package.json` | `.github/workflows/publish-ui.yml` |
| `@origin-corps/chat-glory` and `@origin-corps/chat-glory-cli` | `apps/chat/package.json` and `apps/chat/alias/package.json`, always the same | `.github/workflows/publish-chat.yml` |
| `@origin-corps/code` and `@origin-corps/code-cli` | `apps/code/package.json` and `apps/code/alias/package.json`, always the same | `.github/workflows/publish-code.yml` |

To release, bump the version in the PR that should ship the change: a patch for fixes, a minor for new or changed
features or API while the version is 0.x. All packages ship v0.0.1 together for the first release. The workflows
publish with npm trusted publishing (OIDC): set this workflow file name as the trusted publisher of each package on
npmjs.com once, and no `NPM_TOKEN` secret is needed.

The app as bundled in glory-server is not versioned this way: it ships in every transformers release, as `b<build>`.

## Provenance

This repository vendors the chat UI (MIT) under `LICENSE` files in each package
(`apps/chat/LICENSE`, `lib/ui/LICENSE`, etc., kept verbatim). Branding, package
names and identifiers have been renamed to Transformers. The vendored brand
colours in `lib/ui/src/lib/styles/colors.css` are MIT (`colors.LICENSE` beside
them); fonts are OFL (`lib/ui/src/lib/assets/fonts/OFL.txt`); the app icon and
favicons in `lib/ui/src/lib/assets/brand/` are original to this repository.
