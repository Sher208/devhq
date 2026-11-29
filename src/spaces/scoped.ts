import type { Pool } from "pg";

/** Only spaces with an explicit actor membership are exposed to an adapter. */
export class ScopedSpaces {
  constructor(private readonly pool: Pool) {}

  async list(actorId: string): Promise<Array<{ id: string; name: string }>> {
    if (typeof actorId !== "string" || !actorId.trim() || actorId.length > 200 || actorId.includes("\0")) throw new Error("Invalid actor");
    const result = await this.pool.query<{ id: string; name: string }>(
      `SELECT s.id,s.name FROM project_spaces s JOIN space_actors a ON a.space_id=s.id
       WHERE a.actor_id=$1 ORDER BY s.created_at,s.id LIMIT 20`, [actorId]);
    return result.rows;
  }
}
