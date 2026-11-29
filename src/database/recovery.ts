import { randomUUID } from "node:crypto";
import type { Pool } from "pg";

/** Conservative startup recovery: no native request is restored without a verified adapter. */
export async function reconcileAfterRestart(pool: Pool): Promise<{ unknownSessions: number; staleRequests: number; invalidatedDecisions: number; uncertainDecisions: number; uncertainNotifications: number }> {
  const client = await pool.connect();
  let started = false;
  let discard = false;
  try {
    await client.query("BEGIN");
    started = true;
    await client.query("SELECT pg_advisory_xact_lock($1, $2)", [1146505297, 4]);
    const sessions = await client.query<{ space_id: string; id: string }>(
      "UPDATE agent_sessions SET state = 'unknown' WHERE state = 'active' RETURNING space_id, id");
    const stale = await client.query<{ space_id: string; id: string }>(
      "UPDATE approval_requests SET state = 'stale' WHERE state = 'pending' RETURNING space_id, id");
    const decisions = await client.query<{ space_id: string; request_id: string }>(
      "UPDATE approval_decisions SET delivery_state = 'uncertain' WHERE delivery_state = 'sending' RETURNING space_id, request_id");
    const unsent = await client.query<{ space_id: string; request_id: string }>(
      "UPDATE approval_decisions SET delivery_state = 'invalidated' WHERE delivery_state = 'not_sent' RETURNING space_id, request_id");
    const notifications = await client.query<{ space_id: string; notification_id: string }>(
      `UPDATE notification_deliveries d SET state = 'uncertain' FROM notifications n
       WHERE n.id = d.notification_id AND d.state = 'sending' RETURNING n.space_id, d.notification_id`);
    for (const row of sessions.rows) {
      await client.query("INSERT INTO audit_events (id, space_id, event_type, correlation_id, payload) VALUES ($1, $2, $3, $4, $5)",
        [randomUUID(), row.space_id, "session.unknown_after_restart", row.id, {}]);
    }
    for (const row of stale.rows) {
      await client.query("INSERT INTO audit_events (id, space_id, event_type, correlation_id, payload) VALUES ($1, $2, $3, $4, $5)",
        [randomUUID(), row.space_id, "approval.stale_after_restart", row.id, {}]);
    }
    for (const row of decisions.rows) {
      await client.query("INSERT INTO audit_events (id, space_id, event_type, correlation_id, payload) VALUES ($1, $2, $3, $4, $5)",
        [randomUUID(), row.space_id, "approval.delivery_uncertain", row.request_id, {}]);
    }
    for (const row of unsent.rows) {
      await client.query("INSERT INTO audit_events (id, space_id, event_type, correlation_id, payload) VALUES ($1, $2, $3, $4, $5)",
        [randomUUID(), row.space_id, "approval.delivery_invalidated", row.request_id, {}]);
    }
    for (const row of notifications.rows) {
      await client.query("INSERT INTO audit_events (id, space_id, event_type, correlation_id, payload) VALUES ($1, $2, $3, $4, $5)",
        [randomUUID(), row.space_id, "notification.delivery_uncertain", row.notification_id, {}]);
    }
    await client.query("COMMIT");
    started = false;
    return { unknownSessions: sessions.rowCount ?? 0, staleRequests: stale.rowCount ?? 0, invalidatedDecisions: unsent.rowCount ?? 0, uncertainDecisions: decisions.rowCount ?? 0, uncertainNotifications: notifications.rowCount ?? 0 };
  } catch (error) {
    if (started) { try { await client.query("ROLLBACK"); } catch { discard = true; } }
    throw error;
  } finally { client.release(discard); }
}
