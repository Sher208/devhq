import { spawn, type ChildProcess } from "node:child_process";
import { open, unlink } from "node:fs/promises";
import { CodexJsonRpc } from "../codex/json-rpc.js";
import { ClarificationRouter } from "./clarification-router.js";
import { ClarificationState } from "./clarification-state.js";
import { SessionLock } from "./session-lock.js";
import { createTelegramBot } from "./bot.js";
import { loadTelegramConfig } from "./config.js";

// This probe only forwards a fixed, non-secret question; it is not a general bot.
const prompt = "I need to choose between two equally valid project names. I have not decided which one. Use the request_user_input tool to ask me which one I prefer; wait for my answer before continuing. Use the exact question: Which project name do you prefer? Please provide the name you choose. Give two options with the exact labels First name and Second name. Allow a custom answer.";
type Active = { child: ChildProcess; rpc: CodexJsonRpc; threadId: string; turnId?: string;
  actor: { userId: number; chatId: number }; router: ClarificationRouter;
  state: ClarificationState; timer?: NodeJS.Timeout; delivered: boolean };
const id = (value: unknown): string | undefined => typeof value === "string" && value.length > 0 ? value : undefined;

async function main(): Promise<void> {
  const config = loadTelegramConfig(process.env);
  const codexBin = process.env.DEVHQ_CODEX_BIN;
  if (!codexBin?.startsWith("/")) throw new Error("DEVHQ_CODEX_BIN must be an absolute path");
  const file = await open(config.lockPath, "wx", 0o600);
  let active: Active | undefined;
  const bot = createTelegramBot(config.token, config.allowlist, (instance) => {
    const end = async (session: Active, message: string) => {
      if (active !== session) return;
      active = undefined;
      if (session.timer) clearTimeout(session.timer);
      session.state.invalidateThread(session.threadId);
      session.rpc.close();
      session.child.kill("SIGTERM");
      await instance.api.sendMessage(session.actor.chatId, message).catch(() => undefined);
    };

    instance.command("clarify", async (ctx) => {
      if (active) { await ctx.reply("A clarification probe is already running."); return; }
      if (!ctx.from) return;
      const env = Object.fromEntries(Object.entries({ HOME: process.env.HOME, PATH: process.env.PATH,
        USER: process.env.USER, LANG: process.env.LANG, CODEX_HOME: process.env.CODEX_HOME })
        .filter(([, value]) => value !== undefined)) as NodeJS.ProcessEnv;
      const child = spawn(codexBin, ["app-server", "--stdio"], { cwd: "/tmp", env, stdio: ["pipe", "pipe", "ignore"] });
      if (!child.stdin || !child.stdout) { child.kill(); await ctx.reply("Codex could not start."); return; }
      const rpc = new CodexJsonRpc(child.stdout, child.stdin);
      const state = new ClarificationState(Date.now, new SessionLock());
      const session: Active = { child, rpc, threadId: "", actor: { userId: ctx.from.id, chatId: ctx.chat.id },
        state, router: new ClarificationRouter(state), delivered: false };
      active = session;
      child.once("error", () => { void end(session, "Codex could not start."); });
      child.once("exit", () => { void end(session, "Codex exited before the clarification completed."); });
      session.timer = setTimeout(() => { void end(session, "Clarification probe expired; session stopped."); }, 120000);
      rpc.onServerRequest = (request) => {
        void (async () => {
          const p = request.params;
          if (active !== session || request.method !== "item/tool/requestUserInput" ||
              p.threadId !== session.threadId || p.turnId !== session.turnId || !id(p.itemId)) {
            await end(session, "Unsupported or mismatched Codex request; session stopped."); return;
          }
          const identity = { threadId: session.threadId, turnId: session.turnId!, itemId: p.itemId as string, rpcId: request.id };
          const result = await session.router.offer({ actor: session.actor, identity, expiresAt: Date.now() + 90000,
            questions: p.questions, send: async (question) => {
              const sent = await instance.api.sendMessage(session.actor.chatId,
                `Codex clarification probe: ${question}\nReply to this message with a non-secret answer.`,
                { reply_markup: { force_reply: true } });
              return sent.message_id;
            } });
          if (result !== "offered") await end(session, "Clarification was unsupported or could not be sent; session stopped.");
        })().catch(() => { void end(session, "Clarification could not be routed safely; session stopped."); });
      };
      rpc.onEvent = (event) => {
        if (event.method === "serverRequest/resolved" && event.params.threadId === session.threadId) {
          session.state.invalidateThread(session.threadId);
        }
        if (event.method === "turn/completed" && event.params.threadId === session.threadId) {
          const turn = event.params.turn as Record<string, unknown> | undefined;
          void end(session, session.delivered
            ? `Clarification sent; Codex turn status: ${turn?.status === "completed" ? "completed" : "unconfirmed"}.`
            : "Codex turn ended without a routed clarification.");
        }
      };
      try {
        await rpc.request("initialize", { clientInfo: { name: "devhq-clarification-probe", version: "0.1" },
          capabilities: { experimentalApi: true, requestAttestation: false } });
        await rpc.notify("initialized");
        const started = await rpc.request("thread/start", { cwd: "/tmp", approvalPolicy: "on-request",
          approvalsReviewer: "user", sandbox: "workspace-write", ephemeral: true, config: { "features.default_mode_request_user_input": true } });
        session.threadId = id((started.thread as Record<string, unknown> | undefined)?.id) ?? "";
        if (!session.threadId) throw new Error("missing thread");
        const turn = await rpc.request("turn/start", { threadId: session.threadId, input: [{ type: "text", text: prompt }] });
        session.turnId = id((turn.turn as Record<string, unknown> | undefined)?.id);
        if (!session.turnId) throw new Error("missing turn");
        if (active === session) await ctx.reply("Clarification probe started; wait for the question.");
      } catch { await end(session, "Clarification probe could not start."); }
    });

    instance.on("message:text", async (ctx) => {
      const session = active;
      const replyToMessageId = ctx.message.reply_to_message?.message_id;
      if (!ctx.from) return;
      if (!session) { await ctx.reply("No clarification is active. Send /clarify to start a new probe."); return; }
      if (!replyToMessageId) { await ctx.reply("Please use Telegram Reply on the clarification question, then send your answer."); return; }
      const result = await session.router.reply({ replyToMessageId, actor: { userId: ctx.from.id, chatId: ctx.chat.id },
        text: ctx.message.text, isLive: (identity) => active === session && identity.threadId === session.threadId &&
          identity.turnId === session.turnId && session.rpc.hasOpenRequest(identity.rpcId),
        deliver: async (identity, answer) => {
          if (!(await session.rpc.answer(identity.rpcId, answer))) throw new Error("request no longer active");
          session.delivered = true;
        } });
      await ctx.reply(result === "delivered" ? "Answer sent to Codex." : "Answer unavailable or delivery uncertain.");
    });
  }, "Controlled clarification probe active. Approval decisions are disabled.");
  try {
    process.once("SIGINT", () => bot.stop());
    process.once("SIGTERM", () => bot.stop());
    await bot.start({ allowed_updates: ["message", "callback_query"] });
  } finally {
    if (active) { if (active.timer) clearTimeout(active.timer); active.state.invalidateThread(active.threadId); active.rpc.close(); active.child.kill("SIGTERM"); }
    await file.close();
    await unlink(config.lockPath);
  }
}
main().catch(() => { console.error("Clarification probe failed; check private configuration and connectivity."); process.exitCode = 1; });
