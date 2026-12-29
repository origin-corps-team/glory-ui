#!/usr/bin/env bash
#
# Install Glory UI for development, on Linux and macOS.
#
# Every folder in this repo is its own npm package with its own lockfile, so
# this runs `npm ci` in each of them, in dependency order. Nothing is built:
# `npm run dev` in an app builds what it needs.
#
# Usage:
#   ./install.sh                 install everything
#   ./install.sh --with-browsers also install the Chromium Playwright uses for
#                                the browser tests (large; needs no admin rights)
#   ./install.sh --apps-only     only apps/chat and apps/code
#
# Requires Node.js 20 or later (https://nodejs.org). On Windows use install.ps1.

set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"

WITH_BROWSERS=0
APPS_ONLY=0

for arg in "$@"; do
	case "$arg" in
		--with-browsers) WITH_BROWSERS=1 ;;
		--apps-only) APPS_ONLY=1 ;;
		-h | --help)
			sed -n '2,16p' "$0" | sed 's/^# \{0,1\}//'
			exit 0
			;;
		*)
			echo "Unknown option: $arg (see --help)" >&2
			exit 2
			;;
	esac
done

command -v node >/dev/null 2>&1 || {
	echo "Node.js is not installed. Install Node.js 20 or later from https://nodejs.org and run this again." >&2
	exit 1
}

NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"

if [ "$NODE_MAJOR" -lt 20 ]; then
	echo "Node.js $(node -v) is too old: both apps need Node.js 20 or later." >&2
	exit 1
fi

echo "Glory UI install: node $(node -v), npm $(npm -v)"
echo

PACKAGES=()

if [ "$APPS_ONLY" -eq 0 ]; then
	PACKAGES+=(lib/ui lib/voice lib/harness lib/huggingface lib/demo)
fi

PACKAGES+=(apps/chat apps/code)

for dir in "${PACKAGES[@]}"; do
	echo "==> $dir"
	(cd "$ROOT/$dir" && npm ci --no-audit --no-fund)
	echo
done

if [ "$WITH_BROWSERS" -eq 1 ]; then
	echo "==> Playwright Chromium (browser tests)"
	(cd "$ROOT/apps/chat" && npx playwright install chromium)
	echo
fi

cat <<'DONE'
Glory UI is installed. Start the apps in two terminals:

  apps/chat:  npm run dev     # http://127.0.0.1:5180
  apps/code:  npm run dev     # http://127.0.0.1:5181

Both dev servers need a glory-server to talk to. Start one from the
transformers checkout with a bootable model, e.g. the tiny.quant test model:

  fusion-model-server --model path/to/tiny.quant --port 9931

Then open an app and pick the model. Checks and tests:

  npm run check      # types
  npm run test:unit  # unit tests (no browsers)
DONE
