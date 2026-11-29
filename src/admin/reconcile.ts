import pg from "pg";
import { ApprovalStore } from "../approvals/store.js";
import { NotificationService } from "../notifications/service.js";

/** Trusted local operator must establish the external outcome before invoking. */
async function main(): Promise<void> {
  const [kind, ...args] = process.argv.slice(2);
  const database = process.env.DEVHQ_DATABASE_URL;
  const uid = process.getuid?.();
  if (!database || uid === undefined || uid === 0) throw new Error("Invalid configuration");
  const pool = new pg.Pool({ connectionString: database });
  try {
    const operator = `uid:${uid}`;
    if (kind === "approval" && args.length === 3 && args[0] && args[1] && (args[2] === "delivered" || args[2] === "invalidated")) {
      await new ApprovalStore(pool).resolveUncertain(args[0], args[1], operator, args[2]);
    } else if (kind === "notification" && args.length === 4 && args[0] && args[1] && args[2] && (args[3] === "delivered" || args[3] === "not_delivered")) {
      await new NotificationService(pool).resolveUncertain(args[0], args[1], args[2], operator, args[3]);
    } else throw new Error("Invalid arguments");
    console.log("Delivery reconciliation recorded.");
  } finally { await pool.end(); }
}
main().catch(() => { console.error("Reconciliation failed; check arguments and database access."); process.exitCode = 1; });
