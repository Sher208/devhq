import { createHash } from "node:crypto";
import type { Pool } from "pg";
import { formatIssueDraft, type IssueDraft } from "./issue-draft.js";

type Intent = { id: string; state: "pending" | "claimed" | "uncertain" | "created"; issue_number: number | null; issue_url: string | null };

/** Durable create ownership. A caller must authenticate the actor before invoking this service. */
export class IssueIntents {
  constructor(private readonly pool: Pool) {}

  async prepare(id: string, spaceId: string, repositoryId: string, actorId: string, draft: IssueDraft): Promise<Intent> {
    if (!actorId || actorId.length > 200 || actorId.includes("\0")) throw new Error("Invalid actor");
    const formatted = formatIssueDraft(draft);
    const hash = createHash("sha256").update(JSON.stringify(formatted)).digest("hex");
    const result = await this.pool.query<Intent>(`INSERT INTO github_issue_intents (id,space_id,repository_id,actor_id,draft_hash,state)
      SELECT $1,$2,r.id,$4,$5,'pending' FROM github_repositories r
      JOIN space_actors a ON a.space_id=r.space_id AND a.actor_id=$4
      WHERE r.id=$3 AND r.space_id=$2
      ON CONFLICT (id) DO UPDATE SET id=github_issue_intents.id
      WHERE github_issue_intents.space_id=EXCLUDED.space_id AND github_issue_intents.repository_id=EXCLUDED.repository_id
        AND github_issue_intents.actor_id=EXCLUDED.actor_id AND github_issue_intents.draft_hash=EXCLUDED.draft_hash
      RETURNING id,state,issue_number,issue_url`, [id, spaceId, repositoryId, actorId, hash]);
    if (!result.rows[0]) throw new Error("Issue intent conflict or access denied");
    return result.rows[0];
  }

  /** Only the winner may perform one external request. A crash leaves a claim requiring reconciliation. */
  async claim(id: string, spaceId: string, actorId: string): Promise<boolean> {
    const result = await this.pool.query(`UPDATE github_issue_intents i SET state='claimed'
      WHERE i.id=$1 AND i.space_id=$2 AND i.actor_id=$3 AND i.state='pending'
      AND EXISTS (SELECT 1 FROM space_actors a WHERE a.space_id=i.space_id AND a.actor_id=$3)`, [id, spaceId, actorId]);
    return result.rowCount === 1;
  }

  /** Resolve the registered target while atomically claiming exactly the validated draft. */
  async claimForCreate(id: string, spaceId: string, repositoryId: string, actorId: string, draft: IssueDraft): Promise<{ owner: string; name: string } | null> {
    const hash = createHash("sha256").update(JSON.stringify(formatIssueDraft(draft))).digest("hex");
    const result = await this.pool.query<{ owner: string; name: string }>(`UPDATE github_issue_intents i SET state='claimed'
      FROM github_repositories r WHERE i.id=$1 AND i.space_id=$2 AND i.repository_id=$3 AND i.actor_id=$4
      AND i.draft_hash=$5 AND i.state='pending' AND r.id=i.repository_id AND r.space_id=i.space_id
      AND EXISTS (SELECT 1 FROM space_actors a WHERE a.space_id=i.space_id AND a.actor_id=$4)
      RETURNING r.owner,r.name`, [id, spaceId, repositoryId, actorId, hash]);
    return result.rows[0] ?? null;
  }

  async markUncertain(id: string): Promise<void> {
    const result = await this.pool.query("UPDATE github_issue_intents SET state='uncertain' WHERE id=$1 AND state='claimed'", [id]);
    if (result.rowCount !== 1) throw new Error("Issue intent is not claimed");
  }

  /** Trusted operator supplies independently verified GitHub evidence. Never resets a claim for retry. */
  async recordCreated(id: string, number: number, url: string, operatorId: string): Promise<void> {
    if (!Number.isSafeInteger(number) || number < 1 || !operatorId?.trim() || operatorId.length > 200 || operatorId.includes("\0")) throw new Error("Invalid reconciliation evidence");
    const client = await this.pool.connect();
    let active = false, discard = false;
    try {
      await client.query("BEGIN"); active = true;
      const result = await client.query<{ space_id: string; owner: string; name: string }>(`SELECT i.space_id,r.owner,r.name FROM github_issue_intents i
        JOIN github_repositories r ON r.id=i.repository_id WHERE i.id=$1 AND i.state IN ('claimed','uncertain') FOR UPDATE OF i`, [id]);
      const row = result.rows[0];
      if (!row || url.toLowerCase() !== `https://github.com/${row.owner}/${row.name}/issues/${number}`.toLowerCase()) throw new Error("Invalid reconciliation evidence");
      await client.query("UPDATE github_issue_intents SET state='created',issue_number=$2,issue_url=$3 WHERE id=$1", [id, number, url]);
      await client.query("INSERT INTO audit_events (id,space_id,event_type,correlation_id,payload) VALUES (gen_random_uuid(),$1,'github.issue_created',$2,$3)", [row.space_id, id, { number, url, operatorId }]);
      await client.query("COMMIT"); active = false;
    } catch (error) {
      if (active) { try { await client.query("ROLLBACK"); } catch { discard = true; } }
      throw error;
    } finally { client.release(discard); }
  }
}
