import { parseIdList, type TelegramAllowlist } from "./policy.js";

export type TelegramConfig = {
  token: string;
  allowlist: TelegramAllowlist;
  lockPath: string;
};

export function loadTelegramConfig(env: NodeJS.ProcessEnv): TelegramConfig {
  const token = env.DEVHQ_TELEGRAM_BOT_TOKEN;
  if (!token || !/^\d+:[A-Za-z0-9_-]+$/.test(token)) {
    throw new Error("DEVHQ_TELEGRAM_BOT_TOKEN is missing or malformed");
  }
  const lockPath = env.DEVHQ_TELEGRAM_LOCK_PATH;
  if (!lockPath || !lockPath.startsWith("/")) {
    throw new Error("DEVHQ_TELEGRAM_LOCK_PATH must be an absolute path");
  }
  return {
    token,
    lockPath,
    allowlist: {
      userIds: parseIdList(env.DEVHQ_TELEGRAM_USER_IDS, "DEVHQ_TELEGRAM_USER_IDS"),
      chatIds: parseIdList(env.DEVHQ_TELEGRAM_CHAT_IDS, "DEVHQ_TELEGRAM_CHAT_IDS"),
    },
  };
}
