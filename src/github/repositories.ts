import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { validateRepository } from "./issues.js";

export type RegisteredRepository = { id: string; spaceId: string; owner: string; name: string };
type RepositoryRow = { id: string; space_id: string; owner: string; name: string };
const map = (row: RepositoryRow): RegisteredRepository => ({ id: row.id, spaceId: row.space_id, owner: row.owner, name: row.name });

/** Provisioning requires an authenticated trusted operator; listing is scoped to space membership. */
export class GitHubRepositories {
  constructor(private readonly pool: Pool) {}

  async register(spaceId: string, owner: string, name: string, operatorId: string): Promise<RegisteredRepository> {
    validateRepository(owner, name);
    if (typeof operatorId !== "string" || !operatorId.trim() || operatorId.length > 200 || operatorId.includes("\0")) throw new Error("Invalid operator");
    const client = await this.pool.connect();
    let active = false, discard = false;
    try {
      await client.query("BEGIN"); active = true;
      const inserted = await client.query<RepositoryRow>(
        `INSERT INTO github_repositories (id,space_id,owner,name) VALUES ($1,$2,$3,$4)
         ON CONFLICT (space_id,lower(owner),lower(name)) DO NOTHING RETURNING id,space_id,owner,name`,
        [randomUUID(), spaceId, owner, name]);
      let row = inserted.rows[0];
      if (row) {
        await client.query("INSERT INTO audit_events (id,space_id,event_type,correlation_id,payload) VALUES ($1,$2,'repository.registered',$1,$3)",
          [randomUUID(), spaceId, { repositoryId: row.id, operatorId }]);
      } else {
        const existing = await client.query<RepositoryRow>("SELECT id,space_id,owner,name FROM github_repositories WHERE space_id=$1 AND lower(owner)=lower($2) AND lower(name)=lower($3)", [spaceId, owner, name]);
        row = existing.rows[0];
      }
      if (!row) throw new Error("Repository registration failed");
      await client.query("COMMIT"); active = false;
      return map(row);
    } catch (error) {
      if (active) { try { await client.query("ROLLBACK"); } catch { discard = true; } }
      throw error;
    } finally { client.release(discard); }
  }

  async list(spaceId: string, actorId: string): Promise<RegisteredRepository[]> {
    if (typeof actorId !== "string" || !actorId.trim() || actorId.length > 200 || actorId.includes("\0")) throw new Error("Invalid actor");
    const result = await this.pool.query<RepositoryRow>(`SELECT r.id,r.space_id,r.owner,r.name FROM github_repositories r
      JOIN space_actors a ON a.space_id=r.space_id WHERE r.space_id=$1 AND a.actor_id=$2 ORDER BY lower(r.owner),lower(r.name)`, [spaceId, actorId]);
    return result.rows.map(map);
  }
}
