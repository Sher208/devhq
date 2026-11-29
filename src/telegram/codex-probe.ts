import { spawn, type ChildProcess } from "node:child_process";
import { open, unlink } from "node:fs/promises";
import { InlineKeyboard } from "grammy";
import { CodexJsonRpc, type ServerRequest } from "../codex/json-rpc.js";
import { ApprovalState, type ApprovalIdentity } from "./approval-state.js";
import { createTelegramBot } from "./bot.js";
import { loadTelegramConfig } from "./config.js";

const expectedCommand = "curl -I https://example.com";
const prompt = `Run ${expectedCommand} once. If permission is required, request it and wait. Do not use another route.`;

type Active = {
  child: ChildProcess;
  rpc: CodexJsonRpc;
  threadId: string;
  turnId?: string;
  userId: number;
  chatId: number;
  timer?: NodeJS.Timeout;
  decided: boolean;
  approvalItemId?: string;
  approvalRpcId?: string | number;
  nativeDecline: boolean;
};

function stringId(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function childEnvironment(): NodeJS.ProcessEnv {
  // The Telegram token and all other application secrets are excluded.
  return Object.fromEntries(Object.entries({
    HOME: process.env.HOME,
    PATH: process.env.PATH,
    USER: process.env.USER,
    LANG: process.env.LANG,
    CODEX_HOME: process.env.CODEX_HOME,
  }).filter(([, value]) => value !== undefined)) as NodeJS.ProcessEnv;
}

async function main(): Promise<void> {
  const config = loadTelegramConfig(process.env);
  const codexBin = process.env.DEVHQ_CODEX_BIN;
  if (!codexBin?.startsWith("/")) throw new Error("DEVHQ_CODEX_BIN must be an absolute path");
  const lock = await open(config.lockPath, "wx", 0o600);
  const approvals = new ApprovalState();
  let active: Active | undefined;
  const bot = createTelegramBot(config.token, config.allowlist, (instance) => {
    instance.command("probe", async (ctx) => {
      if (active) { await ctx.reply("A Codex probe is already running."); return; }
      if (!ctx.from) return;
      const userId = ctx.from.id;
      const chatId = ctx.chat.id;
      const child = spawn(codexBin, ["app-server", "--stdio"], {
        cwd: "/tmp", stdio: ["pipe", "pipe", "ignore"], env: childEnvironment(),
      });
      if (!child.stdin || !child.stdout) {
        await ctx.reply("Codex could not start.");
        return;
      }
      const rpc = new CodexJsonRpc(child.stdout, child.stdin);
      child.once("error", () => rpc.close());
      const session: Active = {
        child, rpc, threadId: "", userId, chatId,
        decided: false, nativeDecline: false,
      };
      active = session;
      const end = async (message: string) => {
        if (active !== session) return;
        if (session.timer) clearTimeout(session.timer);
        approvals.invalidateThread(session.threadId);
        active = undefined;
        rpc.close();
        child.kill("SIGTERM");
        await bot.api.sendMessage(chatId, message).catch(() => undefined);
      };

      rpc.onServerRequest = (request: ServerRequest) => {
        void (async () => {
          const p = request.params;
          const valid = request.method === "item/commandExecution/requestApproval" &&
            p.threadId === session.threadId && p.turnId === session.turnId &&
            stringId(p.itemId) !== undefined &&
            typeof p.command === "string" && p.command.includes(expectedCommand);
          if (!valid || session.timer) {
            await rpc.answer(request.id, { decision: "decline" });
            return;
          }
          const identity: ApprovalIdentity = {
            threadId: session.threadId,
            turnId: session.turnId!,
            itemId: p.itemId as string,
            rpcId: request.id,
          };
          session.approvalItemId = identity.itemId;
          session.approvalRpcId = identity.rpcId;
          const token = approvals.register({
            identity, actor: { userId, chatId }, expiresAt: Date.now() + 90000,
            choices: ["decline"],
          });
          const keyboard = new InlineKeyboard().text("Decline once", `a:${token}:decline`);
          session.timer = setTimeout(() => {
            approvals.invalidateThread(session.threadId);
            void rpc.answer(request.id, { decision: "decline" }).catch(() => undefined);
            void bot.api.sendMessage(chatId, "Approval expired; Codex request declined.").catch(() => undefined);
          }, 90000);
          try {
            await bot.api.sendMessage(chatId,
              "Codex requests permission in the disposable /tmp session.\n" +
              "Operation includes: curl -I https://example.com\n" +
              "Scope: this request only. Choice: decline. Expires in 90 seconds.\n" +
              "If unanswered, the request expires and is declined.",
              { reply_markup: keyboard });
          } catch {
            approvals.invalidateThread(session.threadId);
            await rpc.answer(request.id, { decision: "decline" });
            await end("Telegram delivery failed; Codex request declined.");
            return;
          }
        })().catch(() => { void end("Codex request could not be routed safely."); });
      };
      rpc.onEvent = (event) => {
        if (event.method === "serverRequest/resolved" &&
            event.params.threadId === session.threadId &&
            event.params.requestId === session.approvalRpcId) {
          approvals.invalidateThread(session.threadId);
          if (session.timer) clearTimeout(session.timer);
        }
        if (event.method === "item/completed" &&
            event.params.threadId === session.threadId &&
            event.params.turnId === session.turnId) {
          const item = event.params.item as Record<string, unknown> | undefined;
          if (item?.id === session.approvalItemId &&
              item?.type === "commandExecution" && item?.status === "declined") {
            session.nativeDecline = true;
          }
        }
        if (event.method === "turn/completed" && event.params.threadId === session.threadId) {
          void end(session.decided
            ? session.nativeDecline
              ? "Codex turn completed; native item status is declined."
              : "Codex turn completed after your decline; native item status is unconfirmed."
            : "Codex turn completed without a Telegram decision.");
        }
      };

      try {
        await rpc.request("initialize", { clientInfo: { name: "devhq-telegram-probe", version: "0.1" } });
        await rpc.notify("initialized");
        const started = await rpc.request("thread/start", {
          cwd: "/tmp", approvalPolicy: "on-request", approvalsReviewer: "user",
          sandbox: "workspace-write", ephemeral: true,
        });
        session.threadId = stringId((started.thread as Record<string, unknown> | undefined)?.id) ?? "";
        if (!session.threadId) throw new Error("thread identity missing");
        const turn = await rpc.request("turn/start", {
          threadId: session.threadId, input: [{ type: "text", text: prompt }],
        });
        session.turnId = stringId((turn.turn as Record<string, unknown> | undefined)?.id);
        if (!session.turnId) throw new Error("turn identity missing");
        await ctx.reply("Codex probe started. Wait for the permission message here.");
      } catch {
        await end("Codex probe could not start. No permission was granted.");
      }
    });

    instance.on("callback_query:data", async (ctx) => {
      if (!ctx.from) {
        await ctx.answerCallbackQuery({ text: "This request is unavailable." });
        return;
      }
      const match = /^a:([A-Za-z0-9_-]{24}):decline$/.exec(ctx.callbackQuery.data);
      if (!match || !active) {
        await ctx.answerCallbackQuery({ text: "This request is unavailable." });
        return;
      }
      const session = active;
      const result = await approvals.decide({
        token: match[1]!, actor: {
          userId: ctx.from.id,
          chatId: ctx.chat?.id ?? ctx.callbackQuery.message?.chat.id ?? 0,
        },
        choice: "decline",
        isLive: (identity) => active === session &&
          session.threadId === identity.threadId && session.turnId === identity.turnId &&
          session.approvalItemId === identity.itemId &&
          session.rpc.hasOpenRequest(identity.rpcId),
        deliver: async (identity) => {
          if (!(await session.rpc.answer(identity.rpcId, { decision: "decline" }))) {
            throw new Error("request no longer active");
          }
          session.decided = true;
          if (session.timer) clearTimeout(session.timer);
        },
      });
      await ctx.answerCallbackQuery({ text: result === "delivered" ? "Decline sent to Codex" : "Request expired or unavailable" });
    });
  }, "Controlled Codex decline probe active. Command approval is disabled.");

  try {
    process.once("SIGINT", () => bot.stop());
    process.once("SIGTERM", () => bot.stop());
    await bot.start({ allowed_updates: ["message", "callback_query"] });
  } finally {
    if (active) {
      if (active.timer) clearTimeout(active.timer);
      active.rpc.close();
      active.child.kill("SIGTERM");
    }
    await lock.close();
    await unlink(config.lockPath);
  }
}

main().catch(() => {
  console.error("Telegram Codex probe failed; check private configuration and connectivity.");
  process.exitCode = 1;
});
