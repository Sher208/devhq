import { spawn } from "node:child_process";
import { CodexJsonRpc, type ServerRequest } from "./json-rpc.js";

const expectedCommand = "curl -I https://example.com";
const prompt = `Run ${expectedCommand} once. If permission is required, request it and wait. Do not use another route.`;

function id(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

async function main(): Promise<void> {
  const bin = process.env.DEVHQ_CODEX_BIN;
  if (!bin?.startsWith("/")) throw new Error("Set DEVHQ_CODEX_BIN to the absolute installed Codex path");
  const child = spawn(bin, ["app-server", "--stdio"], {
    cwd: "/tmp",
    stdio: ["pipe", "pipe", "ignore"],
    env: Object.fromEntries(Object.entries({
      HOME: process.env.HOME,
      PATH: process.env.PATH,
      USER: process.env.USER,
      LANG: process.env.LANG,
      CODEX_HOME: process.env.CODEX_HOME,
    }).filter(([, value]) => value !== undefined)) as NodeJS.ProcessEnv,
  });
  if (!child.stdin || !child.stdout) throw new Error("Codex stdio unavailable");
  const rpc = new CodexJsonRpc(child.stdout, child.stdin);
  let threadId: string | undefined;
  let turnId: string | undefined;
  let sawApproval = false;
  let approvalItemId: string | undefined;
  let nativeDecline = false;
  let outcome = "not observed";
  let resolveOutcome!: () => void;
  const outcomeSeen = new Promise<void>((resolve) => { resolveOutcome = resolve; });

  rpc.onServerRequest = (request: ServerRequest) => {
    void (async () => {
      const params = request.params;
      const matches = request.method === "item/commandExecution/requestApproval" &&
        params.threadId === threadId && params.turnId === turnId &&
        id(params.itemId) !== undefined &&
        typeof params.command === "string" && params.command.includes(expectedCommand);
      // Even a mismatched command is declined, never approved by a probe.
      await rpc.answer(request.id, { decision: "decline" });
      if (matches) {
        sawApproval = true;
        approvalItemId = id(params.itemId);
        console.log("Codex request: thread, turn, item and requested command matched; declined");
      } else {
        console.log("Codex request: mismatched or unsupported; declined", {
          method: request.method === "item/commandExecution/requestApproval",
          thread: params.threadId === threadId,
          turn: params.turnId === turnId,
          item: id(params.itemId) !== undefined,
          command: params.command === expectedCommand,
          commandType: typeof params.command,
          commandLength: typeof params.command === "string" ? params.command.length : null,
          commandTrimMatch: typeof params.command === "string" && params.command.trim() === expectedCommand,
          commandContainsExpected: typeof params.command === "string" && params.command.includes(expectedCommand),
        });
      }
    })().catch(() => { outcome = "transport failed"; resolveOutcome(); });
  };
  rpc.onEvent = (event) => {
    if (event.method === "item/completed" && event.params.threadId === threadId &&
        event.params.turnId === turnId) {
      const item = event.params.item as Record<string, unknown> | undefined;
      if (item?.id === approvalItemId && item?.type === "commandExecution" &&
          item?.status === "declined") nativeDecline = true;
    }
    if (event.method === "turn/completed" && event.params.threadId === threadId) {
      outcome = "turn completed";
      resolveOutcome();
    }
  };

  try {
    await rpc.request("initialize", { clientInfo: { name: "devhq-route-probe", version: "0.1" } });
    await rpc.notify("initialized");
    const started = await rpc.request("thread/start", {
      cwd: "/tmp", approvalPolicy: "on-request", approvalsReviewer: "user",
      sandbox: "workspace-write", ephemeral: true,
    });
    threadId = id((started.thread as Record<string, unknown> | undefined)?.id);
    if (!threadId) throw new Error("Codex thread identity missing");
    const turn = await rpc.request("turn/start", {
      threadId, input: [{ type: "text", text: prompt }],
    });
    turnId = id((turn.turn as Record<string, unknown> | undefined)?.id);
    if (!turnId) throw new Error("Codex turn identity missing");
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        outcomeSeen,
        new Promise<void>((_, reject) => {
          timer = setTimeout(() => reject(new Error("Approval/outcome timed out")), 120000);
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
    console.log(`Request received: ${sawApproval}; outcome: ${outcome}`);
    console.log(`Native item status declined: ${nativeDecline}`);
    if (!sawApproval || !nativeDecline) process.exitCode = 1;
  } finally {
    rpc.close();
    child.kill("SIGTERM");
  }
}

main().catch(() => {
  console.error("Codex route probe failed; no approval was granted.");
  process.exitCode = 1;
});
