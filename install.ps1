#
# Install Glory UI for development, on Windows.
#
# Every folder in this repo is its own npm package with its own lockfile, so
# this runs `npm ci` in each of them, in dependency order. Nothing is built:
# `npm run dev` in an app builds what it needs.
#
# Usage:
#   .\install.ps1                  install everything
#   .\install.ps1 -WithBrowsers    also install the Chromium Playwright uses for
#                                  the browser tests (large; needs no admin rights)
#   .\install.ps1 -AppsOnly        only apps/chat and apps/code
#
# Requires Node.js 20 or later (https://nodejs.org). On Linux and macOS use install.sh.

param(
	[switch]$WithBrowsers,
	[switch]$AppsOnly
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
	Write-Error 'Node.js is not installed. Install Node.js 20 or later from https://nodejs.org and run this again.'
	exit 1
}

$nodeMajor = [int](node -p 'process.versions.node.split(".")[0]')

if ($nodeMajor -lt 20) {
	Write-Error "Node.js $(node -v) is too old: both apps need Node.js 20 or later."
	exit 1
}

Write-Host "Glory UI install: node $(node -v), npm $(npm -v)"
Write-Host ''

$packages = @()

if (-not $AppsOnly) {
	$packages += @('lib/ui', 'lib/voice', 'lib/harness', 'lib/huggingface', 'lib/demo')
}

$packages += @('apps/chat', 'apps/code')

foreach ($dir in $packages) {
	Write-Host "==> $dir"

	Push-Location (Join-Path $Root $dir)
	try {
		npm ci --no-audit --no-fund
		if ($LASTEXITCODE -ne 0) { throw "npm ci failed in $dir" }
	}
	finally {
		Pop-Location
	}

	Write-Host ''
}

if ($WithBrowsers) {
	Write-Host '==> Playwright Chromium (browser tests)'

	Push-Location (Join-Path $Root 'apps/chat')
	try {
		npx playwright install chromium
		if ($LASTEXITCODE -ne 0) { throw 'playwright install failed' }
	}
	finally {
		Pop-Location
	}

	Write-Host ''
}

@'
Glory UI is installed. Start the apps in two terminals:

  apps/chat:  npm run dev     # http://127.0.0.1:5180
  apps/code:  npm run dev     # http://127.0.0.1:5181

Both dev servers need a glory-server to talk to. Start one from the
transformers checkout with a bootable model, e.g. the tiny.quant test model:

  fusion-model-server --model path/to/tiny.quant --port 9931

Then open an app and pick the model. Checks and tests:

  npm run check      # types
  npm run test:unit  # unit tests (no browsers)
'@ | Write-Host
