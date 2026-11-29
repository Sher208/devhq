import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { GitHubIssues, validateRepository } from "./issues.js";
import { GitHubProjectFields, type Priority } from "./project-fields.js";
import { GitHubProjectItems } from "./project-items.js";

type Target = { owner: string; name: string; project_owner: string; project_number: number };
/** Caller authenticates actors; each operation independently verifies membership. */
export class GitHubBacklog {
  constructor(private readonly pool: Pool, private readonly issues: GitHubIssues, private readonly fields: GitHubProjectFields, private readonly items: GitHubProjectItems) {}
  async configure(repositoryId: string, owner: string, number: number, operatorId: string): Promise<void> {
    validateRepository(owner, "project");
    if (!Number.isSafeInteger(number) || number < 1 || !operatorId?.trim() || operatorId.length > 200 || operatorId.includes("\0")) throw new Error("Invalid Project configuration");
    await this.fields.read(owner, number);
    const client = await this.pool.connect();
    let active = false, discard = false;
    try {
      await client.query("BEGIN"); active = true;
      const repo = await client.query<{ space_id: string }>("SELECT space_id FROM github_repositories WHERE id=$1 FOR UPDATE", [repositoryId]);
      if (!repo.rows[0]) throw new Error("Repository not registered");
      await client.query(`INSERT INTO github_repository_projects (repository_id,project_owner,project_number) VALUES ($1,$2,$3)
        ON CONFLICT (repository_id) DO UPDATE SET project_owner=EXCLUDED.project_owner,project_number=EXCLUDED.project_number,configured_at=now()`, [repositoryId, owner, number]);
      await client.query("INSERT INTO audit_events (id,space_id,event_type,correlation_id,payload) VALUES ($1,$2,'github.project_configured',$1,$3)", [randomUUID(), repo.rows[0].space_id, { repositoryId, owner, number, operatorId }]);
      await client.query("COMMIT"); active = false;
    } catch (error) { if (active) { try { await client.query("ROLLBACK"); } catch { discard = true; } } throw error; }
    finally { client.release(discard); }
  }
  private async target(spaceId: string, repositoryId: string, actorId: string): Promise<Target> {
    const result = await this.pool.query<Target>(`SELECT r.owner,r.name,p.project_owner,p.project_number FROM github_repositories r
      JOIN github_repository_projects p ON p.repository_id=r.id JOIN space_actors a ON a.space_id=r.space_id
      WHERE r.space_id=$1 AND r.id=$2 AND a.actor_id=$3`, [spaceId, repositoryId, actorId]);
    if (!result.rows[0]) throw new Error("Repository unavailable");
    return result.rows[0];
  }
  async list(spaceId: string, repositoryId: string, actorId: string, page = 1) {
    const target = await this.target(spaceId, repositoryId, actorId);
    return this.issues.list(target.owner, target.name, page);
  }
  async dependencies(spaceId: string, repositoryId: string, actorId: string, number: number, page = 1) {
    const target = await this.target(spaceId, repositoryId, actorId);
    return this.issues.dependencies(target.owner, target.name, number, page);
  }
  async priority(spaceId: string, repositoryId: string, actorId: string, number: number): Promise<Priority | null> {
    const target = await this.target(spaceId, repositoryId, actorId);
    const fields = await this.fields.read(target.project_owner, target.project_number);
    const issue = await this.items.issueId(target.owner, target.name, number);
    // Adding is a mutation; reading must never add an issue. A read-only item lookup is needed here.
    const item = await this.items.find(fields.projectId, issue);
    return item ? this.items.readPriority(item, fields) : null;
  }
  async metadata(spaceId: string, repositoryId: string, actorId: string, number: number): Promise<Record<string, string | number | null> | null> {
    const target = await this.target(spaceId, repositoryId, actorId);
    const fields = await this.fields.read(target.project_owner, target.project_number);
    const issue = await this.items.issueId(target.owner, target.name, number);
    const item = await this.items.find(fields.projectId, issue);
    return item ? this.items.readMetadata(item, fields.projectId) : null;
  }
  async status(spaceId: string, repositoryId: string, actorId: string, number: number): Promise<{ githubStatus: string | null; status: string | null }> {
    const target = await this.target(spaceId, repositoryId, actorId);
    const fields = await this.fields.read(target.project_owner, target.project_number);
    const issue = await this.items.issueId(target.owner, target.name, number);
    const item = await this.items.find(fields.projectId, issue);
    const githubStatus = item ? await this.items.readStatus(item, fields.projectId) : null;
    const mappings: Record<string, string> = { "Todo": "Backlog", "Ready": "Ready", "Awaiting assignment approval": "Awaiting assignment approval", "Planning": "Planning", "Awaiting plan approval": "Awaiting plan approval", "In Progress": "In progress", "Awaiting agent input": "Awaiting agent input", "In review": "In review", "Blocked": "Blocked", "Done": "Done" };
    return { githubStatus, status: githubStatus && Object.hasOwn(mappings, githubStatus) ? mappings[githubStatus]! : null };
  }
  async setPriority(id: string, spaceId: string, repositoryId: string, actorId: string, number: number, priority: Priority): Promise<void> {
    if (!Number.isSafeInteger(number) || number < 1 || !["P0", "P1", "P2", "P3"].includes(priority)) throw new Error("Invalid priority request");
    const target = await this.target(spaceId, repositoryId, actorId);
    const fields = await this.fields.read(target.project_owner, target.project_number);
    const issue = await this.items.issueId(target.owner, target.name, number);
    // The claim is inserted before any Project mutation. A crash leaves it unresolved.
    const claim = await this.pool.query<{ state: string }>(`INSERT INTO github_priority_intents (id,space_id,repository_id,actor_id,issue_number,priority,state)
      SELECT $1,$2,r.id,$4,$5,$6,'claimed' FROM github_repositories r JOIN space_actors a ON a.space_id=r.space_id
      WHERE r.id=$3 AND r.space_id=$2 AND a.actor_id=$4
      ON CONFLICT (id) DO UPDATE SET id=github_priority_intents.id
      WHERE github_priority_intents.space_id=EXCLUDED.space_id AND github_priority_intents.repository_id=EXCLUDED.repository_id
      AND github_priority_intents.actor_id=EXCLUDED.actor_id AND github_priority_intents.issue_number=EXCLUDED.issue_number
      AND github_priority_intents.priority=EXCLUDED.priority AND github_priority_intents.state='applied'
      RETURNING state`, [id, spaceId, repositoryId, actorId, number, priority]);
    if (!claim.rows[0]) throw new Error("Priority request requires reconciliation");
    if (claim.rows[0].state === "applied") return;
    try {
      const item = await this.items.add(fields.projectId, issue);
      await this.items.setPriority(fields, item, priority);
      if (await this.items.readPriority(item, fields) !== priority) throw new Error("Priority differs after update");
      const client = await this.pool.connect();
      let active = false, discard = false;
      try {
        await client.query("BEGIN"); active = true;
        const updated = await client.query("UPDATE github_priority_intents SET state='applied' WHERE id=$1 AND state='claimed'", [id]);
        if (updated.rowCount !== 1) throw new Error("Priority request state changed");
        await client.query("INSERT INTO audit_events (id,space_id,event_type,correlation_id,payload) VALUES ($1,$2,'github.priority_changed',$3,$4)", [randomUUID(), spaceId, id, { repositoryId, number, priority, actorId }]);
        await client.query("COMMIT"); active = false;
      } catch (error) { if (active) { try { await client.query("ROLLBACK"); } catch { discard = true; } } throw error; }
      finally { client.release(discard); }
    } catch {
      await this.pool.query("UPDATE github_priority_intents SET state='uncertain' WHERE id=$1 AND state='claimed'", [id]).catch(() => undefined);
      throw new Error("Priority change outcome requires reconciliation");
    }
  }

  /** Only a trusted operator with the exclusive core lease may reconcile an interrupted request. */
  async reconcilePriority(id: string, outcome: "applied" | "not_applied", evidence: string, operatorId: string): Promise<void> {
    if (!["applied", "not_applied"].includes(outcome) || !evidence?.trim() || evidence.length > 1000 || evidence.includes("\0") || !operatorId?.trim() || operatorId.length > 200 || operatorId.includes("\0")) throw new Error("Invalid reconciliation evidence");
    const client = await this.pool.connect();
    let active = false, discard = false;
    try {
      await client.query("BEGIN"); active = true;
      const changed = await client.query<{ space_id: string }>("UPDATE github_priority_intents SET state=$2 WHERE id=$1 AND state IN ('claimed','uncertain') RETURNING space_id", [id, outcome]);
      if (!changed.rows[0]) throw new Error("Priority request is not unresolved");
      await client.query("INSERT INTO audit_events (id,space_id,event_type,correlation_id,payload) VALUES ($1,$2,'github.priority_reconciled',$3,$4)", [randomUUID(), changed.rows[0].space_id, id, { outcome, evidence, operatorId }]);
      await client.query("COMMIT"); active = false;
    } catch (error) { if (active) { try { await client.query("ROLLBACK"); } catch { discard = true; } } throw error; }
    finally { client.release(discard); }
  }

}
