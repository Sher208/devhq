import { randomUUID } from "node:crypto";
import type { Pool } from "pg";

/** Operator-only provisioning boundary. Callers must authenticate the operator. */
export class SpacePermissions {
  constructor(private readonly pool: Pool) {}

  async setDecisionAccess(spaceId: string, actorId: string, allowed: boolean, operatorId: string): Promise<void> {
    if (!validActor(actorId) || !validActor(operatorId) || typeof allowed !== "boolean") throw new Error("Invalid permission input");
    const client = await this.pool.connect();
    let active = false, discard = false;
    try {
      await client.query("BEGIN"); active = true;
      const changed = await client.query(`INSERT INTO space_actors (space_id,actor_id,can_decide) VALUES ($1,$2,$3)
        ON CONFLICT (space_id,actor_id) DO UPDATE SET can_decide=EXCLUDED.can_decide
        WHERE space_actors.can_decide IS DISTINCT FROM EXCLUDED.can_decide RETURNING actor_id`, [spaceId, actorId, allowed]);
      if (changed.rowCount) {
        await client.query("INSERT INTO audit_events (id,space_id,event_type,correlation_id,payload) VALUES ($1,$2,'space.permission_changed',$1,$3)",
          [randomUUID(), spaceId, { actorId, allowed, operatorId }]);
      }
      await client.query("COMMIT"); active = false;
    } catch (error) {
      if (active) { try { await client.query("ROLLBACK"); } catch { discard = true; } }
      throw error;
    } finally { client.release(discard); }
  }
}

function validActor(value: unknown): value is string {
  return typeof value === "string" && !!value.trim() && value.length <= 200 && !value.includes("\0");
}
