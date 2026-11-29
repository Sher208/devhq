import { randomBytes } from "node:crypto";
import { SessionLock } from "./session-lock.js";

export type ApprovalChoice = "accept" | "decline" | "cancel";
export type ApprovalIdentity = {
  threadId: string;
  turnId: string;
  itemId: string;
  rpcId: number | string;
};
export type ApprovalActor = { userId: number; chatId: number };
export type ApprovalOutcome = {
  identity: ApprovalIdentity;
  choice: ApprovalChoice;
  status: "delivered" | "uncertain";
  decidedAt: number;
};

type Pending = {
  identity: ApprovalIdentity;
  actor: ApprovalActor;
  expiresAt: number;
  choices: ReadonlySet<ApprovalChoice>;
  state: "pending" | "delivering" | "delivered" | "uncertain";
};

export class ApprovalState {
  readonly #pending = new Map<string, Pending>();
  readonly #outcomes: ApprovalOutcome[] = [];
  readonly #lock: SessionLock;
  readonly #now: () => number;

  constructor(now: () => number = Date.now, lock = new SessionLock()) {
    this.#now = now;
    this.#lock = lock;
  }

  get outcomes(): readonly ApprovalOutcome[] {
    return this.#outcomes;
  }

  register(input: {
    identity: ApprovalIdentity;
    actor: ApprovalActor;
    expiresAt: number;
    choices: readonly ApprovalChoice[];
  }): string {
    if (!input.identity.threadId || !input.identity.turnId || !input.identity.itemId ||
        (typeof input.identity.rpcId !== "number" && typeof input.identity.rpcId !== "string") ||
        (typeof input.identity.rpcId === "string" && !input.identity.rpcId) ||
        !Number.isSafeInteger(input.actor.userId) || !Number.isSafeInteger(input.actor.chatId) ||
        !Number.isFinite(input.expiresAt) || input.expiresAt <= this.#now() ||
        input.choices.length === 0 || input.choices.some((choice) =>
          !["accept", "decline", "cancel"].includes(choice))) {
      throw new Error("Invalid approval request");
    }
    // One shared connection-scoped lock owns registration across input routes.
    this.#lock.register(input.identity);
    const token = randomBytes(18).toString("base64url");
    this.#pending.set(token, {
      identity: { ...input.identity },
      actor: { ...input.actor },
      expiresAt: input.expiresAt,
      choices: new Set(input.choices),
      state: "pending",
    });
    return token;
  }

  async decide(input: {
    token: string;
    actor: ApprovalActor;
    choice: ApprovalChoice;
    isLive: (identity: ApprovalIdentity) => boolean | Promise<boolean>;
    deliver: (identity: ApprovalIdentity, choice: ApprovalChoice) => Promise<void>;
  }): Promise<"delivered" | "rejected" | "uncertain"> {
    const request = this.#pending.get(input.token);
    if (!request || request.state !== "pending" ||
        request.actor.userId !== input.actor.userId ||
        request.actor.chatId !== input.actor.chatId ||
        !request.choices.has(input.choice) || this.#now() >= request.expiresAt) {
      return "rejected";
    }

    if (!this.#lock.acquire(request.identity.threadId)) return "rejected";

    // Claim synchronously before an asynchronous liveness check or delivery.
    request.state = "delivering";
    try {
      if (!(await input.isLive(request.identity)) || request.state !== "delivering" || this.#now() >= request.expiresAt) {
        request.state = "uncertain";
        return "rejected";
      }
      await input.deliver(request.identity, input.choice);
      request.state = "delivered";
      this.#outcomes.push({
        identity: request.identity,
        choice: input.choice,
        status: "delivered",
        decidedAt: this.#now(),
      });
      return "delivered";
    } catch {
      // Delivery may have reached Codex before transport failure. Never replay.
      request.state = "uncertain";
      this.#outcomes.push({
        identity: request.identity,
        choice: input.choice,
        status: "uncertain",
        decidedAt: this.#now(),
      });
      return "uncertain";
    } finally {
      this.#lock.release(request.identity.threadId);
    }
  }

  invalidateThread(threadId: string): void {
    for (const request of this.#pending.values()) {
      if (request.identity.threadId === threadId && (request.state === "pending" || request.state === "delivering")) {
        request.state = "uncertain";
      }
    }
  }
}
