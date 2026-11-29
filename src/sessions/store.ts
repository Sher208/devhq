import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import type { ApprovalChoice } from "../approvals/store.js";

/** Trusted runtime-facing persistence; it does not authenticate or control providers. */
export class SessionStore {
  constructor(private readonly pool: Pool) {}

  async register(spaceId: string, provider: string, externalId: string, capabilities: Record<string, boolean> = {}): Promise<string> {
    if (!valid(provider, 100) || !valid(externalId, 500) || !capabilities || typeof capabilities !== "object" || Array.isArray(capabilities) ||
        Object.entries(capabilities).some(([key, value]) => !/^[a-z][a-z0-9_]{0,63}$/.test(key) || typeof value !== "boolean") || Object.keys(capabilities).length > 50) throw new Error("Invalid session");
    const id = randomUUID();
    await this.pool.query(`WITH inserted AS (
        INSERT INTO agent_sessions (space_id,id,provider,external_id,state,capabilities) VALUES ($1,$2,$3,$4,'active',$6) RETURNING id,space_id
      ), audit AS (
        INSERT INTO audit_events (id,space_id,event_type,correlation_id,payload)
        SELECT $5,space_id,'session.registered',id,'{}'::jsonb FROM inserted
      ) SELECT id FROM inserted`, [spaceId, id, provider, externalId, randomUUID(), capabilities]);
    return id;
  }

  async addRequest(spaceId: string, sessionId: string, externalId: string, expiresAt: Date, choices: ApprovalChoice[]): Promise<string> {
    if (!valid(externalId, 500) || !(expiresAt instanceof Date) || !Number.isFinite(expiresAt.valueOf()) ||
        !Array.isArray(choices) || choices.length < 1 || choices.length > 2 || new Set(choices).size !== choices.length ||
        choices.some((choice) => choice !== "decline" && choice !== "approve_once")) throw new Error("Invalid approval request");
    const id = randomUUID();
    const result = await this.pool.query(
      `WITH active_session AS (SELECT id FROM agent_sessions
       WHERE space_id=$1 AND id=$3 AND state='active' FOR UPDATE),
       inserted AS (INSERT INTO approval_requests (space_id,id,session_id,external_id,state,expires_at,allowed_choices)
       SELECT $1,$2,id,$4,'pending',$5,$6 FROM active_session
       WHERE $5::timestamptz > clock_timestamp() RETURNING id,space_id
       ), audit AS (INSERT INTO audit_events (id,space_id,event_type,correlation_id,payload)
         SELECT $7,space_id,'approval.requested',id,'{}'::jsonb FROM inserted)
       SELECT id FROM inserted`,
      [spaceId, id, sessionId, externalId, expiresAt, choices, randomUUID()]);
    if (result.rowCount !== 1) throw new Error("Session or request unavailable");
    return id;
  }

  async end(spaceId: string, sessionId: string): Promise<void> {
    const client = await this.pool.connect();
    let active = false, discard = false;
    try {
      await client.query("BEGIN"); active = true;
      const session = await client.query("UPDATE agent_sessions SET state='ended' WHERE space_id=$1 AND id=$2 AND state IN ('active','unknown') RETURNING id", [spaceId, sessionId]);
      if (session.rowCount !== 1) throw new Error("Session unavailable");
      await client.query("UPDATE approval_requests SET state='stale' WHERE space_id=$1 AND session_id=$2 AND state='pending'", [spaceId, sessionId]);
      await client.query(`UPDATE approval_decisions d SET delivery_state='invalidated'
        FROM approval_requests r WHERE d.space_id=r.space_id AND d.request_id=r.id AND r.space_id=$1 AND r.session_id=$2 AND d.delivery_state='not_sent'`, [spaceId, sessionId]);
      await client.query("INSERT INTO audit_events (id,space_id,event_type,correlation_id,payload) VALUES ($1,$2,'session.ended',$3,'{}')", [randomUUID(), spaceId, sessionId]);
      await client.query("COMMIT"); active = false;
    } catch (error) {
      if (active) { try { await client.query("ROLLBACK"); } catch { discard = true; } }
      throw error;
    } finally { client.release(discard); }
  }
}

function valid(value: unknown, max: number): value is string {
  return typeof value === "string" && !!value.trim() && value.length <= max && !value.includes("\0");
}
