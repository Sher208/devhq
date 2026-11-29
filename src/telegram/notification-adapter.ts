import type { NotificationAdapter } from "../notifications/dispatcher.js";
import type { ClaimedNotification } from "../notifications/service.js";

/** All destinations must be private chats from the operator-controlled allowlist. */
export class TelegramNotificationAdapter implements NotificationAdapter {
  constructor(private readonly sendMessage: (chatId: number, body: string) => Promise<unknown>, private readonly allowedChatIds: ReadonlySet<number>) {}

  async send(delivery: ClaimedNotification): Promise<"delivered" | "not_delivered" | "uncertain"> {
    if (!/^[1-9]\d*$/.test(delivery.destination)) return "not_delivered";
    const chatId = Number(delivery.destination);
    if (!Number.isSafeInteger(chatId) || !this.allowedChatIds.has(chatId)) return "not_delivered";
    try {
      await this.sendMessage(chatId, delivery.body);
      return "delivered";
    } catch {
      return "uncertain";
    }
  }
}
