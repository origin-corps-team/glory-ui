#!/bin/sh
# Runs both apps of the glory-ui image: the chat app on port 3000, the code
# app on port 3001. Flags given to the container go to both CLIs.
set -eu

chat_port="${GLORY_CHAT_PORT:-3000}"
code_port="${GLORY_CODE_PORT:-3001}"

node /app/chat/bin/cli.js --host 0.0.0.0 --port "$chat_port" --no-open "$@" &
chat_pid=$!

node /app/code/bin/cli.js --host 0.0.0.0 --port "$code_port" --no-open "$@" &
code_pid=$!

# Stop both together on a stop signal from the container runtime.
trap 'kill "$chat_pid" "$code_pid" 2>/dev/null || true' INT TERM

# If either app exits, stop the other and report the first non-zero status.
chat_status=0
code_status=0
wait "$chat_pid" || chat_status=$?
kill "$code_pid" 2>/dev/null || true
wait "$code_pid" || code_status=$?

if [ "$chat_status" -ne 0 ]; then
	exit "$chat_status"
fi

exit "$code_status"
