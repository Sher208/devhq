#!/usr/bin/env bash
set -euo pipefail
if [[ $# != 1 || ! $1 =~ ^[1-9][0-9]*$ || ${DEVHQ_DISPOSABLE_DATABASE:-} != yes || -z ${DEVHQ_TEST_DATABASE_URL:-} ]]; then
  echo "Usage: set DEVHQ_DISPOSABLE_DATABASE=yes and DEVHQ_TEST_DATABASE_URL for a disposable database, then run: bash scripts/telegram_notification_probe.sh PRIVATE_CHAT_ID" >&2
  exit 2
fi
npm run build
if [[ -z ${DEVHQ_TELEGRAM_BOT_TOKEN:-} ]]; then
  read -r -s -p "Paste the BotFather token, then press Enter (input hidden): " DEVHQ_TELEGRAM_BOT_TOKEN
  printf '\n'
fi
if [[ -z $DEVHQ_TELEGRAM_BOT_TOKEN ]]; then echo "No token entered." >&2; exit 1; fi
export DEVHQ_TELEGRAM_BOT_TOKEN
export DEVHQ_TELEGRAM_PROBE_CHAT_ID="$1"
node dist/telegram/notification-probe.js
