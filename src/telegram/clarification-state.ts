import { randomBytes } from "node:crypto";
import type { ApprovalActor, ApprovalIdentity } from "./approval-state.js";
import { SessionLock } from "./session-lock.js";

type Pending = {
  actor: ApprovalActor;
  identity: ApprovalIdentity;
  questionId: string;
  expiresAt: number;
  state: "pending" | "claimed" | "invalid";
};

// One question per request until multi-question routing is verified against Codex.
export class ClarificationState {
  readonly #requests = new Map<string, Pending>();
  constructor(readonly now: () => number = Date.now, readonly lock = new SessionLock()) {}

  register(input: { actor: ApprovalActor; identity: ApprovalIdentity; questionId: string; expiresAt: number }): string {
    const { actor, identity, questionId, expiresAt } = input;
    if (!Number.isSafeInteger(actor.userId) || !Number.isSafeInteger(actor.chatId) ||
        !identity.threadId || !identity.turnId || !identity.itemId ||
        !((typeof identity.rpcId === "string" && identity.rpcId.length > 0) ||
          (typeof identity.rpcId === "number" && Number.isSafeInteger(identity.rpcId))) ||
        !questionId || !Number.isFinite(expiresAt) || expiresAt <= this.now()) {
      throw new Error("Invalid clarification request");
    }
    // One shared connection-scoped lock owns registration across input routes.
    this.lock.register(input.identity);
    const token = randomBytes(18).toString("base64url");
    this.#requests.set(token, { actor: { ...actor }, identity: { ...identity }, questionId, expiresAt, state: "pending" });
    return token;
  }

  async answer(input: { token: string; actor: ApprovalActor; text: string;
    isLive: (identity: ApprovalIdentity) => boolean | Promise<boolean>;
    deliver: (identity: ApprovalIdentity, answer: { answers: Record<string, { answers: string[] }> }) => Promise<void>;
  }): Promise<"delivered" | "rejected" | "uncertain"> {
    const request = this.#requests.get(input.token);
    if (!request || request.state !== "pending" || request.actor.userId !== input.actor.userId ||
        request.actor.chatId !== input.actor.chatId || this.now() >= request.expiresAt ||
        !input.text.trim() || input.text.length > 4000) return "rejected";
    if (!this.lock.acquire(request.identity.threadId)) return "rejected";
    request.state = "claimed";
    try {
      if (!(await input.isLive(request.identity)) || request.state !== "claimed" || this.now() >= request.expiresAt) return "rejected";
      await input.deliver(request.identity, { answers: { [request.questionId]: { answers: [input.text] } } });
      return "delivered";
    } catch {
      return "uncertain";
    } finally {
      request.state = "invalid";
      this.lock.release(request.identity.threadId);
    }
  }

  invalidateThread(threadId: string): void {
    for (const request of this.#requests.values()) {
      if (request.identity.threadId === threadId) request.state = "invalid";
    }
  }
}
