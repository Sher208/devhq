import type { Pool } from "pg";
import type { ProjectSpace, SpaceRepository } from "./service.js";

type SpaceRow = { id: string; name: string; created_at: Date };
const toSpace = (row: SpaceRow): ProjectSpace => ({ id: row.id, name: row.name, createdAt: row.created_at });

/** Queries are parameterized; schema installation is a separate operation. */
export class PostgresSpaceRepository implements SpaceRepository {
  constructor(private readonly pool: Pool) {}

  async create(id: string, name: string): Promise<ProjectSpace> {
    const result = await this.pool.query<SpaceRow>(
      "INSERT INTO project_spaces (id, name) VALUES ($1, $2) RETURNING id, name, created_at", [id, name]);
    const row = result.rows[0];
    if (!row) throw new Error("Space insertion returned no row");
    return toSpace(row);
  }

  async list(): Promise<ProjectSpace[]> {
    const result = await this.pool.query<SpaceRow>(
      "SELECT id, name, created_at FROM project_spaces ORDER BY created_at, id");
    return result.rows.map(toSpace);
  }
}
