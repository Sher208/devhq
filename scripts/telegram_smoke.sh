#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 2 || $# -gt 3 || ! $1 =~ ^[1-9][0-9]*$ || ! $2 =~ ^[1-9][0-9]*$ || ( $# -eq 3 && $3 != probe && $3 != clarify ) ]]; then
  echo "Usage: bash scripts/telegram_smoke.sh USER_ID CHAT_ID [probe|clarify]" >&2
  exit 2
fi

if [[ ! -x node_modules/.bin/tsc ]]; then
  echo "Dependencies are missing. Run npm ci --ignore-scripts first." >&2
  exit 1
fi

state_dir="${HOME}/.local/state/devhq"
mkdir -m 700 -p -- "$state_dir"
if [[ $(stat -c %a -- "$state_dir") != 700 ]]; then
  echo "State directory must have mode 700: $state_dir" >&2
  exit 1
fi

export DEVHQ_TELEGRAM_USER_IDS="$1"
export DEVHQ_TELEGRAM_CHAT_IDS="$2"
export DEVHQ_TELEGRAM_LOCK_PATH="$state_dir/telegram-consumer.lock"

npm run build
entry="dist/telegram/main.js"
instruction="Send /status in its private chat."
if [[ ${3:-} == probe || ${3:-} == clarify ]]; then
  export DEVHQ_CODEX_BIN="${HOME}/.nvm/versions/node/v24.22.3/bin/codex"
  if [[ ! -x $DEVHQ_CODEX_BIN ]]; then
    echo "Pinned Codex 0.172.0 executable is missing." >&2
    exit 1
  fi
  if [[ ${3:-} == clarify ]]; then
    entry="dist/telegram/clarification-probe.js"
    instruction="Send /clarify in its private chat and reply to the question."
  else
    entry="dist/telegram/codex-probe.js"
    instruction="Send /probe in its private chat, then tap Decline once."
  fi
fi
read -r -s -p "Paste the BotFather token, then press Enter (input hidden): " DEVHQ_TELEGRAM_BOT_TOKEN
echo
export DEVHQ_TELEGRAM_BOT_TOKEN
if [[ -z $DEVHQ_TELEGRAM_BOT_TOKEN ]]; then
  echo "No token entered." >&2
  exit 1
fi

echo "Bot running. $instruction Press Ctrl-C here to stop."
node "$entry"
unset DEVHQ_TELEGRAM_BOT_TOKEN
