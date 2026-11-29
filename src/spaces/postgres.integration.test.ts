import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { loadMigrations } from "../database/migrations.js";
import { SpaceService } from "./service.js";
import { PostgresSpaceRepository } from "./postgres.js";

const connectionString = process.env.DEVHQ_TEST_DATABASE_URL;
const enabled = process.env.DEVHQ_DISPOSABLE_DATABASE === "yes" && !!connectionString;
test("spaces persist across database connections", { skip: !enabled }, async () => {
  const admin = new pg.Pool({ connectionString });
  const schema = `test_${randomUUID().replaceAll("-", "")}`;
  await admin.query(`CREATE SCHEMA ${schema}`);
  let pool = new pg.Pool({ connectionString, options: `-c search_path=${schema}` });
  try {
    for (const migration of await loadMigrations("migrations")) await pool.query(migration.sql);
    const original = await new SpaceService(new PostgresSpaceRepository(pool)).create(" Test space ");
    await pool.end();
    pool = new pg.Pool({ connectionString, options: `-c search_path=${schema}` });
    const spaces = await new SpaceService(new PostgresSpaceRepository(pool)).list();
    assert.equal(spaces.length, 1);
    assert.equal(spaces[0]?.id, original.id);
    assert.equal(spaces[0]?.name, "Test space");
  } finally { await pool.end(); await admin.query(`DROP SCHEMA ${schema} CASCADE`); await admin.end(); }
});
