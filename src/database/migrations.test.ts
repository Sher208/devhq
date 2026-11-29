import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadMigrations, migrate } from "./migrations.js";
import type { Pool } from "pg";

test("loads numbered migrations and rejects duplicate versions", async () => {
  const dir = await mkdtemp(join(tmpdir(), "devhq-migrations-"));
  try {
    await writeFile(join(dir, "002_second.sql"), "SELECT 2");
    await writeFile(join(dir, "001_first.sql"), "SELECT 1");
    assert.deepEqual((await loadMigrations(dir)).map((m) => m.version), [1, 2]);
    await writeFile(join(dir, "001_duplicate.sql"), "SELECT 3");
    await assert.rejects(loadMigrations(dir), /duplicate/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("migration errors roll back and release the connection", async () => {
  const commands: string[] = [];
  let released = false;
  const client = { async query(sql: string) { commands.push(sql); if (sql.startsWith("SELECT version")) return { rows: [{ version: 1, name: "missing", checksum: "x" }] }; return { rows: [] }; }, release() { released = true; } };
  const pool = { async connect() { return client; } } as unknown as Pool;
  await assert.rejects(migrate(pool, []), /Applied migration mismatch/);
  assert.equal(commands.at(-1), "ROLLBACK");
  assert.equal(released, true);
});
