import { randomUUID } from "node:crypto";
import type { Pool } from "pg";

export type ApprovalChoice = "approve_once" | "decline";
/** Persists a decision only. Sending it to a provider remains disabled. */
export class ApprovalStore {
  constructor(private readonly pool: Pool) {}

  /** Lists stored candidates for an authorized actor; native liveness is not implied. */
  async listPending(spaceId: string, actorId: string): Promise<Array<{ id: string; sessionId: string; expiresAt: Date; choices: ApprovalChoice[] }>> {
    if (!actorId.trim() || actorId.length > 200 || actorId.includes("\0")) throw new Error("Invalid actor");
    const result = await this.pool.query<{ id: string; session_id: string; expires_at: Date; allowed_choices: ApprovalChoice[] }>(
      `SELECT r.id,r.session_id,r.expires_at,r.allowed_choices FROM approval_requests r
       JOIN agent_sessions s ON s.space_id=r.space_id AND s.id=r.session_id
       JOIN space_actors a ON a.space_id=r.space_id AND a.actor_id=$2 AND a.can_decide
       WHERE r.space_id=$1 AND r.state='pending' AND r.expires_at > clock_timestamp() AND s.state='active'
       ORDER BY r.expires_at,r.id`, [spaceId, actorId]);
    return result.rows.map((row) => ({ id: row.id, sessionId: row.session_id, expiresAt: row.expires_at, choices: row.allowed_choices }));
  }

  async decide(spaceId: string, requestId: string, actorId: string, choice: ApprovalChoice): Promise<void> {
    if (!actorId.trim() || actorId.length > 200 || actorId.includes("\0") || !["approve_once", "decline"].includes(choice)) throw new Error("Invalid decision");
    const client = await this.pool.connect();
    let active = false, discard = false;
    try {
      await client.query("BEGIN"); active = true;
      // Lock the permission row so concurrent revocation serializes with this decision.
      const allowed = await client.query("SELECT 1 FROM space_actors WHERE space_id=$1 AND actor_id=$2 AND can_decide FOR SHARE", [spaceId, actorId]);
      if (allowed.rowCount !== 1) throw new Error("Decision unavailable");
      const session = await client.query(`SELECT s.id FROM agent_sessions s JOIN approval_requests r
        ON s.space_id=r.space_id AND s.id=r.session_id
        WHERE r.space_id=$1 AND r.id=$2 AND s.state='active' FOR SHARE OF s`, [spaceId, requestId]);
      if (session.rowCount !== 1) throw new Error("Decision unavailable");
      const updated = await client.query(
        `UPDATE approval_requests r SET state='decided'
         WHERE r.space_id=$1 AND r.id=$2 AND r.state='pending' AND r.expires_at > clock_timestamp()
           AND $3 = ANY(r.allowed_choices)
           AND EXISTS (SELECT 1 FROM agent_sessions s WHERE s.space_id=r.space_id AND s.id=r.session_id AND s.state='active')
         RETURNING r.id`, [spaceId, requestId, choice]);
      if (updated.rowCount !== 1) throw new Error("Decision unavailable");
      await client.query("INSERT INTO approval_decisions (space_id,request_id,actor_id,choice,delivery_state) VALUES ($1,$2,$3,$4,'not_sent')", [spaceId, requestId, actorId, choice]);
      await client.query("INSERT INTO audit_events (id,space_id,event_type,correlation_id,payload) VALUES ($1,$2,'approval.decided',$3,$4)", [randomUUID(), spaceId, requestId, { actorId, choice }]);
      await client.query("COMMIT"); active = false;
    } catch (error) {
      if (active) { try { await client.query("ROLLBACK"); } catch { discard = true; } }
      throw error;
    } finally { client.release(discard); }
  }

  /** Record verified manual evidence; this never sends or retries a decision. */
  async resolveUncertain(spaceId: string, requestId: string, operatorId: string, outcome: "delivered" | "invalidated"): Promise<void> {
    if (!operatorId.trim() || operatorId.length > 200 || operatorId.includes("\0") || !["delivered", "invalidated"].includes(outcome)) throw new Error("Invalid reconciliation");
    const client = await this.pool.connect();
    let active = false, discard = false;
    try {
      await client.query("BEGIN"); active = true;
      const result = await client.query("UPDATE approval_decisions SET delivery_state=$3 WHERE space_id=$1 AND request_id=$2 AND delivery_state='uncertain' RETURNING request_id", [spaceId, requestId, outcome]);
      if (result.rowCount !== 1) throw new Error("Decision unavailable for reconciliation");
      await client.query("INSERT INTO audit_events (id,space_id,event_type,correlation_id,payload) VALUES ($1,$2,'approval.reconciled',$3,$4)",
        [randomUUID(), spaceId, requestId, { operatorId, outcome }]);
      await client.query("COMMIT"); active = false;
    } catch (error) {
      if (active) { try { await client.query("ROLLBACK"); } catch { discard = true; } }
      throw error;
    } finally { client.release(discard); }
  }
}
