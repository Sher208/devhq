import { setTimeout as sleep } from "node:timers/promises";
import { dispatchOne, type NotificationAdapter } from "./dispatcher.js";
import type { NotificationService } from "./service.js";

/** The caller owns lifecycle and must start only after core recovery succeeds. */
export async function runNotificationWorker(service: NotificationService, channel: string, adapter: NotificationAdapter, signal: AbortSignal): Promise<void> {
  while (!signal.aborted) {
    let dispatched = false;
    try { dispatched = await dispatchOne(service, channel, adapter); } catch { /* retry storage access after delay */ }
    if (!dispatched && !signal.aborted) {
      try { await sleep(5000, undefined, { signal }); } catch { if (!signal.aborted) throw new Error("Notification worker interrupted"); }
    }
  }
}
