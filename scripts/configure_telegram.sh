#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 2 || ! $1 =~ ^[1-9][0-9]*$ || ! $2 =~ ^[1-9][0-9]*$ ]]; then
  echo "Usage: bash scripts/configure_telegram.sh USER_ID PRIVATE_CHAT_ID" >&2
  exit 2
fi

umask 077
config_dir="${HOME}/.config/devhq"
state_dir="${HOME}/.local/state/devhq"
mkdir -p -m 700 -- "$config_dir" "$state_dir"
for dir in "$config_dir" "$state_dir"; do
  if [[ -L $dir || ! -O $dir || $(stat -c %a -- "$dir") != 700 ]]; then
    echo "Directory must be owned by you, not a symlink, and have mode 700: $dir" >&2
    exit 1
  fi
done
config_file="$config_dir/telegram.env"
if [[ -e $config_file || -L $config_file ]]; then
  echo "Configuration already exists; no changes made: $config_file" >&2
  exit 1
fi
read -r -s -p "Paste the BotFather token, then press Enter (input hidden): " bot_token
printf '\n'
if [[ ! $bot_token =~ ^[0-9]+:[A-Za-z0-9_-]+$ ]]; then
  echo "Token is missing or malformed; no configuration was written." >&2
  exit 1
fi
set -o noclobber
{
  printf 'export DEVHQ_TELEGRAM_BOT_TOKEN=%q\n' "$bot_token"
  printf 'export DEVHQ_TELEGRAM_USER_IDS=%q\n' "$1"
  printf 'export DEVHQ_TELEGRAM_CHAT_IDS=%q\n' "$2"
  printf 'export DEVHQ_TELEGRAM_LOCK_PATH=%q\n' "$state_dir/telegram-consumer.lock"
} > "$config_file"
unset bot_token
printf 'Saved private Telegram configuration to %s\n' "$config_file"
