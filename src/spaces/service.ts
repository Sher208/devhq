import { randomUUID } from "node:crypto";

export type ProjectSpace = { id: string; name: string; createdAt: Date };
export interface SpaceRepository {
  create(id: string, name: string): Promise<ProjectSpace>;
  list(): Promise<ProjectSpace[]>;
}

/** Application boundary shared by future interfaces. */
export class SpaceService {
  constructor(private readonly repository: SpaceRepository) {}

  async create(name: unknown): Promise<ProjectSpace> {
    if (typeof name !== "string") throw new Error("Invalid space name");
    const normalized = name.trim();
    if (!normalized || Array.from(normalized).length > 100 || normalized.includes("\u0000")) {
      throw new Error("Invalid space name");
    }
    return this.repository.create(randomUUID(), normalized);
  }

  async list(): Promise<ProjectSpace[]> {
    return this.repository.list();
  }
}
