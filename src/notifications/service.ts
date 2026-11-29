import { randomUUID } from "node:crypto";
import type { Pool } from "pg";

export type CoreEvent = { id: string; type: "session.status_changed" | "approval.status_changed"; spaceId: string; correlationId: string };
export type ClaimedNotification = { notificationId: string; channel: string; destination: string; body: string; attempt: number };

/** Persists a typed event and its notification atomically; adapters own channel delivery. */
export class NotificationService {
  constructor(private readonly pool: Pool) {}

  async publish(event: CoreEvent, body: string, channel: string, destination: string): Promise<string> {
    if (!["session.status_changed", "approval.status_changed"].includes(event.type) ||
        !body.trim() || body.length > 2000 || !channel.trim() || channel.length > 100 ||
        !destination.trim() || destination.length > 200 || [body, channel, destination].some((s) => s.includes("\0"))) {
      throw new Error("Invalid notification");
    }
    const client = await this.pool.connect();
    let active = false, discard = false;
    try {
      await client.query("BEGIN"); active = true;
      const notificationId = randomUUID();
      const inserted = await client.query("INSERT INTO audit_events (id,space_id,event_type,correlation_id,payload) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING RETURNING id", [event.id, event.spaceId, event.type, event.correlationId, {}]);
      if (inserted.rowCount === 0) {
        const prior = await client.query<{ id: string }>(`SELECT n.id FROM audit_events e
          JOIN notifications n ON n.event_id=e.id AND n.space_id=e.space_id
          JOIN notification_deliveries d ON d.notification_id=n.id
          WHERE e.id=$1 AND e.space_id=$2 AND e.event_type=$3 AND e.correlation_id=$4
            AND n.body=$5 AND d.channel=$6 AND d.destination=$7`,
          [event.id, event.spaceId, event.type, event.correlationId, body, channel, destination]);
        if (prior.rowCount !== 1 || !prior.rows[0]) throw new Error("Event identity conflict");
        await client.query("COMMIT"); active = false;
        return prior.rows[0].id;
      }
      await client.query("INSERT INTO notifications (id,space_id,event_id,body) VALUES ($1,$2,$3,$4)", [notificationId, event.spaceId, event.id, body]);
      await client.query("INSERT INTO notification_deliveries (notification_id,channel,destination,state) VALUES ($1,$2,$3,'pending')", [notificationId, channel, destination]);
      await client.query("COMMIT"); active = false;
      return notificationId;
    } catch (error) {
      if (active) { try { await client.query("ROLLBACK"); } catch { discard = true; } }
      throw error;
    } finally { client.release(discard); }
  }

  /** Claims at most one ready delivery; interrupted claims become uncertain on restart. */
  async claim(channel: string): Promise<ClaimedNotification | null> {
    if (!channel.trim() || channel.length > 100 || channel.includes("\0")) throw new Error("Invalid channel");
    const result = await this.pool.query<{ notification_id: string; channel: string; destination: string; body: string; attempts: number }>(
      `WITH candidate AS (
         SELECT notification_id, channel, destination FROM notification_deliveries
         WHERE channel = $1 AND state = 'pending' AND (next_attempt_at IS NULL OR next_attempt_at <= now())
         ORDER BY notification_id, destination FOR UPDATE SKIP LOCKED LIMIT 1
       ), claimed AS (
         UPDATE notification_deliveries d SET state = 'sending', attempts = attempts + 1
         FROM candidate c WHERE d.notification_id = c.notification_id AND d.channel = c.channel AND d.destination = c.destination
         RETURNING d.notification_id, d.channel, d.destination, d.attempts
       ) SELECT claimed.*, n.body FROM claimed JOIN notifications n ON n.id = claimed.notification_id`, [channel]);
    const row = result.rows[0];
    return row ? { notificationId: row.notification_id, channel: row.channel, destination: row.destination, body: row.body, attempt: row.attempts } : null;
  }

  /** Retry only a confirmed non-delivery; unknown outcomes must be reconciled manually. */
  async finish(delivery: ClaimedNotification, outcome: "delivered" | "not_delivered" | "uncertain"): Promise<void> {
    if (!["delivered", "not_delivered", "uncertain"].includes(outcome)) throw new Error("Invalid delivery outcome");
    const state = outcome === "delivered" ? "delivered" : outcome === "uncertain" ? "uncertain" : delivery.attempt >= 5 ? "failed" : "pending";
    const delaySeconds = Math.min(300, 2 ** delivery.attempt);
    const result = await this.pool.query(
      `UPDATE notification_deliveries SET state=$5,
       next_attempt_at=CASE WHEN $5 = 'pending' THEN now() + $6 * interval '1 second' ELSE NULL END
       WHERE notification_id=$1 AND channel=$2 AND destination=$3 AND attempts=$4 AND state='sending'`,
      [delivery.notificationId, delivery.channel, delivery.destination, delivery.attempt, state, delaySeconds]);
    if (result.rowCount !== 1) throw new Error("Delivery is no longer claimable");
  }

  /** A trusted operator must verify the outcome before calling this method. */
  async resolveUncertain(notificationId: string, channel: string, destination: string, operatorId: string, outcome: "delivered" | "not_delivered"): Promise<void> {
    if (!operatorId.trim() || operatorId.length > 200 || operatorId.includes("\0") || !["delivered", "not_delivered"].includes(outcome)) throw new Error("Invalid reconciliation");
    const client = await this.pool.connect();
    let active = false, discard = false;
    try {
      await client.query("BEGIN"); active = true;
      const result = await client.query<{ space_id: string }>(`UPDATE notification_deliveries d
        SET state=CASE WHEN $4='delivered' THEN 'delivered' WHEN d.attempts >= 5 THEN 'failed' ELSE 'pending' END,
            next_attempt_at=CASE WHEN $4='not_delivered' AND d.attempts < 5 THEN clock_timestamp() ELSE NULL END
        FROM notifications n WHERE n.id=d.notification_id AND d.notification_id=$1 AND d.channel=$2 AND d.destination=$3 AND d.state='uncertain'
        RETURNING n.space_id`, [notificationId, channel, destination, outcome]);
      const row = result.rows[0];
      if (!row) throw new Error("Delivery unavailable for reconciliation");
      await client.query("INSERT INTO audit_events (id,space_id,event_type,correlation_id,payload) VALUES ($1,$2,'notification.reconciled',$3,$4)",
        [randomUUID(), row.space_id, notificationId, { operatorId, outcome, channel }]);
      await client.query("COMMIT"); active = false;
    } catch (error) {
      if (active) { try { await client.query("ROLLBACK"); } catch { discard = true; } }
      throw error;
    } finally { client.release(discard); }
  }
}
