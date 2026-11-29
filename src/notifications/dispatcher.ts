import type { ClaimedNotification, NotificationService } from "./service.js";

/** Adapters must report not_delivered only when they can prove no message was sent. */
export interface NotificationAdapter {
  send(delivery: ClaimedNotification): Promise<"delivered" | "not_delivered" | "uncertain">;
}

export async function dispatchOne(service: NotificationService, channel: string, adapter: NotificationAdapter): Promise<boolean> {
  const delivery = await service.claim(channel);
  if (!delivery) return false;
  let outcome: "delivered" | "not_delivered" | "uncertain";
  try { outcome = await adapter.send(delivery); } catch { outcome = "uncertain"; }
  if (outcome !== "delivered" && outcome !== "not_delivered" && outcome !== "uncertain") outcome = "uncertain";
  await service.finish(delivery, outcome);
  return true;
}
