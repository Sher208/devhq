"""Show private sender IDs without printing a Telegram bot token or messages."""

import getpass
import json
import sys
import urllib.error
import urllib.request


def call_api(token: str, method: str):
    request = urllib.request.Request(
        f"https://api.telegram.org/bot{token}/{method}",
        headers={"Accept": "application/json"},
    )
    with urllib.request.urlopen(request, timeout=15) as response:
        payload = json.load(response)
    if payload.get("ok") is not True:
        raise ValueError("Telegram rejected the request")
    return payload["result"]


def main() -> int:
    token = getpass.getpass("Paste the bot token from BotFather, then press Enter: ").strip()
    if not token:
        print("No token entered.")
        return 1

    try:
        identity = call_api(token, "getMe")
        updates = call_api(token, "getUpdates")
    except (urllib.error.URLError, TimeoutError, ValueError, KeyError):
        print("Could not read bot details. Check the token and Pi network connection.")
        return 1

    print(f"Token belongs to bot: @{identity.get('username', '(unknown)')}")
    print(f"Pending updates: {len(updates)}")

    found = False
    for update in updates:
        message = update.get("message") or {}
        chat = message.get("chat") or {}
        sender = message.get("from") or {}
        if chat.get("type") != "private":
            continue
        if not isinstance(sender.get("id"), int) or not isinstance(chat.get("id"), int):
            continue
        found = True
        print(
            f"Telegram username: @{sender.get('username', '(none)')}\n"
            f"User ID: {sender['id']}\n"
            f"Chat ID: {chat['id']}\n"
        )

    if not found:
        print("No private message found. Send a new message to the bot shown above, then retry.")
        return 1
    print("Use only the IDs on the entry matching your own Telegram account.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
