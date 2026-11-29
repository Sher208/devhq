import pg from "pg";
import { SpacePermissions } from "../spaces/permissions.js";

/** Local administrative command; database credentials are the authority boundary. */
async function main(): Promise<void> {
  const [action, spaceId, actorId, ...extra] = process.argv.slice(2);
  const database = process.env.DEVHQ_DATABASE_URL;
  const uid = process.getuid?.();
  if (!database || (action !== "grant" && action !== "revoke") || !spaceId || !actorId || extra.length || uid === undefined || uid === 0) {
    throw new Error("Invalid arguments");
  }
  const pool = new pg.Pool({ connectionString: database });
  try {
    await new SpacePermissions(pool).setDecisionAccess(spaceId, actorId, action === "grant", `uid:${uid}`);
    console.log("Space permission updated.");
  } finally { await pool.end(); }
}
main().catch(() => { console.error("Permission update failed; check arguments and database access."); process.exitCode = 1; });
