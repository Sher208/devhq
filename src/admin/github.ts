import { startCore } from "../core.js";

/** Local operator CLI: stop the consumer first; the core lease excludes concurrent reconciliation. */
async function main(): Promise<void> {
  const [action, ...args] = process.argv.slice(2);
  const uid = process.getuid?.();
  const database = process.env.DEVHQ_DATABASE_URL, migrations = process.env.DEVHQ_MIGRATIONS_DIRECTORY;
  if (uid === undefined || uid === 0 || !database || !migrations) throw new Error("Invalid configuration");
  const core = await startCore(database, migrations, process.env.DEVHQ_GITHUB_TOKEN);
  try {
    const operator = `uid:${uid}`;
    if (action === "space" && args.length === 1) {
      const space = await core.spaces.create(args[0]);
      console.log(`Space: ${space.id}`);
    } else if (action === "member" && args.length === 2 && args[0] && args[1]) {
      await core.permissions.setDecisionAccess(args[0], args[1], false, operator);
      console.log("Space membership configured; approval decisions disabled for this actor.");
    } else if (action === "repository" && args.length === 3 && args[0] && args[1] && args[2]) {
      const repo = await core.repositories.register(args[0], args[1], args[2], operator);
      console.log(`Repository: ${repo.id}`);
    } else if (action === "project" && args.length === 3 && args[0] && args[1] && args[2] && core.backlog) {
      await core.backlog.configure(args[0], args[1], Number(args[2]), operator);
      console.log("Project configured.");
    } else if (action === "issue-created" && args.length === 3 && args[0] && args[1] && args[2]) {
      await core.issueIntents.recordCreated(args[0], Number(args[1]), args[2], operator);
      console.log("Issue reconciliation recorded.");
    } else if (action === "dependency-reconcile" && args.length === 3 && args[0] && args[1] && args[2]) {
      await core.issueIntents.reconcileDependency(args[0], Number(args[1]), args[2], operator);
      console.log("Dependency reconciliation recorded.");
    } else if (action === "field-reconcile" && args.length === 3 && args[0] && (args[1] === "applied" || args[1] === "not_applied") && args[2] && core.backlog) {
      await core.backlog.reconcileField(args[0], args[1], args[2], operator);
      console.log("Project field reconciliation recorded.");
    } else if (action === "priority-reconcile" && args.length === 3 && args[0] && (args[1] === "applied" || args[1] === "not_applied") && args[2] && core.backlog) {
      await core.backlog.reconcilePriority(args[0], args[1], args[2], operator);
      console.log("Priority reconciliation recorded.");
    } else throw new Error("Invalid arguments");
  } finally { await core.close(); }
}
main().catch(() => { console.error("GitHub administration failed; check arguments, credentials and the core lease."); process.exitCode = 1; });
