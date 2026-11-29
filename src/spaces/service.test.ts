import test from "node:test";
import assert from "node:assert/strict";
import { SpaceService, type ProjectSpace, type SpaceRepository } from "./service.js";

test("space creation validates and normalizes input before persistence", async () => {
  const saved: ProjectSpace[] = [];
  const repository: SpaceRepository = {
    async create(id, name) { const space = { id, name, createdAt: new Date(0) }; saved.push(space); return space; },
    async list() { return saved; },
  };
  const service = new SpaceService(repository);
  for (const value of [null, " ", "x".repeat(101), "bad\0name"]) {
    await assert.rejects(service.create(value), /Invalid space name/);
  }
  assert.equal(saved.length, 0);
  const space = await service.create("  Project  ");
  assert.match(space.id, /^[0-9a-f-]{36}$/);
  assert.equal(space.name, "Project");
  assert.deepEqual(await service.list(), [space]);
});

test("persistence failures propagate to callers", async () => {
  const repository: SpaceRepository = {
    async create() { throw new Error("database unavailable"); },
    async list() { throw new Error("database unavailable"); },
  };
  const service = new SpaceService(repository);
  await assert.rejects(service.create("Project"), /database unavailable/);
  await assert.rejects(service.list(), /database unavailable/);
});
