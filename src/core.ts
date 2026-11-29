import pg from "pg";
import { ApprovalStore } from "./approvals/store.js";
import { loadMigrations, migrate } from "./database/migrations.js";
import { reconcileAfterRestart } from "./database/recovery.js";
import { NotificationService } from "./notifications/service.js";
import { SessionStore } from "./sessions/store.js";
import { PostgresSpaceRepository } from "./spaces/postgres.js";
import { SpaceService } from "./spaces/service.js";

/** Call once before starting adapters. A database lease prevents concurrent cores. */
export async function startCore(connectionString: string, migrationsDirectory: string) {
  if (!connectionString || !migrationsDirectory) throw new Error("Missing core configuration");
  const pool = new pg.Pool({ connectionString });
  let lease: pg.PoolClient | undefined;
  let released = false;
  try {
    lease = await pool.connect();
    const lock = await lease.query<{ acquired: boolean }>("SELECT pg_try_advisory_lock($1,$2) AS acquired", [1146505297, 5]);
    if (!lock.rows[0]?.acquired) throw new Error("Another core holds the database lease");
    lease.on("error", () => {
      if (!released) { released = true; lease?.release(true); }
      void pool.end().catch(() => undefined);
    });
    await migrate(pool, await loadMigrations(migrationsDirectory));
    const recovery = await reconcileAfterRestart(pool);
    return {
      spaces: new SpaceService(new PostgresSpaceRepository(pool)),
      sessions: new SessionStore(pool),
      approvals: new ApprovalStore(pool),
      notifications: new NotificationService(pool),
      recovery,
      close: async () => {
        if (!released) { released = true; lease?.release(); }
        await pool.end();
      },
    };
  } catch (error) {
    if (lease && !released) { released = true; lease.release(true); }
    await pool.end();
    throw error;
  }
}
