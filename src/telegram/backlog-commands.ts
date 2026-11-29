import { createHash } from "node:crypto";
import type { Bot, Context } from "grammy";
import type { GitHubBacklog } from "../github/backlog.js";
import type { GitHubRepositories } from "../github/repositories.js";
import { DependencySyncError, type IssueCreationService } from "../github/create-issue.js";
import type { Priority } from "../github/project-fields.js";

function requestId(ctx: Context, operation: string): string {
  if (!ctx.from || !ctx.chat || !ctx.message) throw new Error("Missing message identity");
  const hash = createHash("sha256").update(`devhq:${operation}:${ctx.chat.id}:${ctx.message.message_id}:${ctx.from.id}`).digest("hex");
  return `${hash.slice(0,8)}-${hash.slice(8,12)}-4${hash.slice(13,16)}-8${hash.slice(17,20)}-${hash.slice(20,32)}`;
}
const actor = (ctx: Context): string => {
  if (!ctx.from || !Number.isSafeInteger(ctx.from.id)) throw new Error("Invalid actor");
  return `telegram:${ctx.from.id}`;
};
const clean = (value: string) => value.replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, 200);

/** Register after the private chat and actor allowlist middleware. */
export function registerBacklogCommands(bot: Bot, repositories: GitHubRepositories, backlog: GitHubBacklog, creation: IssueCreationService): void {
  bot.command("repos", async ctx => {
    try {
      const space = String(ctx.match).trim();
      const repos = await repositories.list(space, actor(ctx));
      await ctx.reply(repos.length ? repos.map(repo => `${repo.owner}/${repo.name} (${repo.id})`).join("\n") : "No repositories are available.");
    } catch { await ctx.reply("Repositories are unavailable. Use /repos SPACE_ID."); }
  });
  bot.command("backlog", async ctx => {
    try {
      const [space, repo, pageText, ...extra] = String(ctx.match).trim().split(/\s+/);
      if (!space || !repo || extra.length) throw new Error("Invalid arguments");
      const page = pageText ? Number(pageText) : 1;
      const result = await backlog.list(space, repo, actor(ctx), page);
      const lines = result.issues.map(issue => `#${issue.number} [${issue.state}] ${clean(issue.title)}\n${issue.url}`);
      if (result.nextPage) lines.push(`Next page: /backlog ${space} ${repo} ${result.nextPage}`);
      if (!lines.length) await ctx.reply("No issues found.");
      let chunk = "";
      for (const line of lines) {
        if (chunk && chunk.length + line.length + 2 > 3900) { await ctx.reply(chunk); chunk = ""; }
        chunk += `${chunk ? "\n\n" : ""}${line}`;
      }
      if (chunk) await ctx.reply(chunk);
    } catch { await ctx.reply("Backlog unavailable. Use /backlog SPACE_ID REPOSITORY_ID [PAGE]."); }
  });
  bot.command("field", async ctx => {
    const id = requestId(ctx, "field");
    try {
      const [space, repo, issue, key, ...parts] = String(ctx.match).trim().split(/\s+/);
      if (!space || !repo || !issue || !key || !parts.length || !/^[1-9][0-9]*$/.test(issue)) throw new Error("Invalid arguments");
      const value = parts.join(" ");
      await backlog.setField(id, space, repo, actor(ctx), Number(issue), key, value);
      await ctx.reply(`Updated ${clean(key)} for #${issue}.`);
    } catch { await ctx.reply(`Field unavailable or change requires reconciliation. Request: ${id}. Use /field SPACE_ID REPOSITORY_ID ISSUE_NUMBER status|category|complexity|agent|mode|order VALUE.`); }
  });
  bot.command("details", async ctx => {
    try {
      const [space, repo, issue, ...extra] = String(ctx.match).trim().split(/\s+/);
      if (!space || !repo || !issue || extra.length || !/^[1-9][0-9]*$/.test(issue)) throw new Error("Invalid arguments");
      const values = await backlog.metadata(space, repo, actor(ctx), Number(issue));
      await ctx.reply(values ? Object.entries(values).map(([key, value]) => `${key}: ${value === null ? "not set" : clean(String(value))}`).join("\n") : "Issue is not in the configured Project.");
    } catch { await ctx.reply("Issue details unavailable. Use /details SPACE_ID REPOSITORY_ID ISSUE_NUMBER."); }
  });
  bot.command("issue_status", async ctx => {
    try {
      const [space, repo, issue, ...extra] = String(ctx.match).trim().split(/\s+/);
      if (!space || !repo || !issue || extra.length || !/^[1-9][0-9]*$/.test(issue)) throw new Error("Invalid arguments");
      const result = await backlog.status(space, repo, actor(ctx), Number(issue));
      await ctx.reply(result.githubStatus ? `GitHub status: ${clean(result.githubStatus)}${result.status ? `\nDevHQ status: ${result.status}` : "\nThis status has no DevHQ mapping."}` : "No GitHub Project status is set.");
    } catch { await ctx.reply("Issue status unavailable. Use /issue_status SPACE_ID REPOSITORY_ID ISSUE_NUMBER."); }
  });
  bot.command("dependencies", async ctx => {
    try {
      const [space, repo, issue, pageText, ...extra] = String(ctx.match).trim().split(/\s+/);
      if (!space || !repo || !issue || extra.length || !/^[1-9][0-9]*$/.test(issue)) throw new Error("Invalid arguments");
      const page = pageText ? Number(pageText) : 1;
      const result = await backlog.dependencies(space, repo, actor(ctx), Number(issue), page);
      const lines = result.issues.map(item => `[${item.state}] ${clean(item.title)}\n${item.url}`);
      if (result.nextPage) lines.push(`Next page: /dependencies ${space} ${repo} ${issue} ${result.nextPage}`);
      if (!lines.length) await ctx.reply("No native GitHub dependencies found.");
      let chunk = "";
      for (const line of lines) {
        if (chunk && chunk.length + line.length + 2 > 3900) { await ctx.reply(chunk); chunk = ""; }
        chunk += `${chunk ? "\n\n" : ""}${line}`;
      }
      if (chunk) await ctx.reply(chunk);
    } catch { await ctx.reply("Dependencies unavailable. Use /dependencies SPACE_ID REPOSITORY_ID ISSUE_NUMBER [PAGE]."); }
  });
  bot.command("priority", async ctx => {
    const id = requestId(ctx, "priority");
    try {
      const [space, repo, issue, priority, ...extra] = String(ctx.match).trim().split(/\s+/);
      if (!space || !repo || !issue || extra.length || !/^[1-9][0-9]*$/.test(issue)) throw new Error("Invalid arguments");
      const number = Number(issue);
      if (priority) {
        if (!["P0", "P1", "P2", "P3"].includes(priority)) throw new Error("Invalid priority");
        await backlog.setPriority(id, space, repo, actor(ctx), number, priority as Priority);
        await ctx.reply(`Priority for #${number}: ${priority}.`);
      } else {
        const current = await backlog.priority(space, repo, actor(ctx), number);
        await ctx.reply(`Priority for #${number}: ${current ?? "not set"}.`);
      }
    } catch { await ctx.reply(`Priority unavailable or change requires reconciliation. Request: ${id}. Use /priority SPACE_ID REPOSITORY_ID ISSUE_NUMBER [P0|P1|P2|P3].`); }
  });
  bot.command("task", async ctx => {
    const id = requestId(ctx, "create");
    try {
      const lines = String(ctx.match).split("\n");
      const [space, repo, ...extra] = (lines.shift() ?? "").trim().split(/\s+/);
      if (!space || !repo || extra.length || lines.length !== 7) throw new Error("Invalid draft");
      const [title, problem, requirements, constraints, dependencies, acceptance, tests] = lines.map(line => line.trim());
      if ([title, problem, requirements, constraints, dependencies, acceptance, tests].some(value => value === undefined)) throw new Error("Invalid draft");
      const draft = { title: title!, problem: problem!, requirements: requirements!, constraints: constraints!, dependencies: dependencies!, acceptance: acceptance!, tests: tests! };
      const issue = await creation.create(id, space, repo, actor(ctx), draft);
      await ctx.reply(`Created #${issue.number}: ${issue.url}\nSet priority with /priority ${space} ${repo} ${issue.number} P1${draft.dependencies ? "\nNative dependencies were linked." : ""}`);
    } catch (error) {
      if (error instanceof DependencySyncError) await ctx.reply(`Issue created: ${error.issue.url}\nNative dependency sync requires reconciliation. Request: ${id}.`);
      else await ctx.reply(`Task unavailable or creation requires reconciliation. Request: ${id}. Send /task SPACE_ID REPOSITORY_ID followed by seven lines: title, problem, requirements, constraints, dependencies (#numbers or blank), acceptance, tests.`);
    }
  });
}
