import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Pool } from "pg";

export type Migration = { version: number; name: string; sql: string; checksum: string };

export async function loadMigrations(directory: string): Promise<Migration[]> {
  const names = (await readdir(directory)).filter((name) => name.endsWith(".sql")).sort();
  const migrations: Migration[] = [];
  for (const name of names) {
    const match = /^(\d{3,})_[a-z0-9_]+\.sql$/.exec(name);
    if (!match) throw new Error(`Invalid migration filename: ${name}`);
    const version = Number(match[1]);
    if (!Number.isSafeInteger(version) || version < 1 || migrations.some((m) => m.version === version)) {
      throw new Error(`Invalid or duplicate migration version: ${name}`);
    }
    const sql = await readFile(join(directory, name), "utf8");
    migrations.push({ version, name, sql, checksum: createHash("sha256").update(sql).digest("hex") });
  }
  return migrations.sort((a, b) => a.version - b.version);
}

/** Applies the complete pending set atomically on one connection. */
export async function migrate(pool: Pool, migrations: Migration[]): Promise<void> {
  const client = await pool.connect();
  let started = false;
  let discard = false;
  try {
    await client.query("BEGIN");
    started = true;
    await client.query("SET LOCAL lock_timeout = '30s'");
    await client.query("SELECT pg_advisory_xact_lock($1, $2)", [1146505297, 3]);
    await client.query(`CREATE TABLE IF NOT EXISTS devhq_migrations (
      version integer PRIMARY KEY, name text NOT NULL, checksum text NOT NULL,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`);
    const result = await client.query<{ version: number; name: string; checksum: string }>(
      "SELECT version, name, checksum FROM devhq_migrations ORDER BY version");
    const seen = new Set<number>();
    let previous = 0;
    for (const migration of migrations) {
      if (!Number.isSafeInteger(migration.version) || migration.version <= previous) throw new Error("Migrations must have unique ascending versions");
      previous = migration.version;
      if (createHash("sha256").update(migration.sql).digest("hex") !== migration.checksum) throw new Error(`Invalid migration checksum: ${migration.version}`);
    }
    for (const row of result.rows) {
      const migration = migrations.find((m) => m.version === row.version);
      if (!migration || row.name !== migration.name || row.checksum !== migration.checksum) throw new Error(`Applied migration mismatch: ${row.version}`);
      seen.add(row.version);
    }
    const maxApplied = Math.max(0, ...seen);
    for (const migration of migrations) {
      if (seen.has(migration.version)) continue;
      if (migration.version < maxApplied) throw new Error(`Missing historical migration: ${migration.version}`);
      await client.query(migration.sql);
      await client.query("INSERT INTO devhq_migrations (version, name, checksum) VALUES ($1, $2, $3)",
        [migration.version, migration.name, migration.checksum]);
    }
    await client.query("COMMIT");
    started = false;
  } catch (error) {
    if (started) {
      try { await client.query("ROLLBACK"); } catch { discard = true; }
    }
    throw error;
  } finally {
    client.release(discard);
  }
}
