import type { ApprovalActor, ApprovalIdentity } from "./approval-state.js";
import { ClarificationState } from "./clarification-state.js";

const PROBE_QUESTION = "Which project name do you prefer? Please provide the name you choose.";

/** Controlled single-question routing. Secret and unrecognized requests need manual handling. */
export class ClarificationRouter {
  readonly #messages = new Map<number, { token: string; actor: ApprovalActor }>();
  constructor(readonly state: ClarificationState) {}

  async offer(input: {
    actor: ApprovalActor; identity: ApprovalIdentity; expiresAt: number;
    questions: unknown;
    send: (question: string) => Promise<number>;
  }): Promise<"offered" | "unsupported" | "uncertain"> {
    if (!Array.isArray(input.questions) || input.questions.length !== 1) return "unsupported";
    const q: unknown = input.questions[0];
    if (!q || typeof q !== "object" || Array.isArray(q)) return "unsupported";
    const question = q as Record<string, unknown>;
    // Only this synthetic, explicitly recognized question and its fixed labels
    // are sent. Descriptions and other model-generated text are never forwarded.
    if (typeof question.id !== "string" || !question.id || question.isSecret !== false ||
        question.isOther !== true || !Array.isArray(question.options) || question.options.length !== 2 ||
        question.options[0]?.label !== "First name" || question.options[1]?.label !== "Second name" ||
        question.question !== PROBE_QUESTION) return "unsupported";
    const token = this.state.register({ actor: input.actor, identity: input.identity,
      questionId: question.id, expiresAt: input.expiresAt });
    try {
      const messageId = await input.send(`${PROBE_QUESTION}\nChoices: First name, Second name, or a custom answer.`);
      if (!Number.isSafeInteger(messageId) || messageId <= 0 || this.#messages.has(messageId)) {
        this.state.invalidateThread(input.identity.threadId);
        return "uncertain";
      }
      this.#messages.set(messageId, { token, actor: { ...input.actor } });
      return "offered";
    } catch {
      this.state.invalidateThread(input.identity.threadId);
      return "uncertain";
    }
  }

  async reply(input: {
    replyToMessageId: number; actor: ApprovalActor; text: string;
    isLive: (identity: ApprovalIdentity) => boolean | Promise<boolean>;
    deliver: (identity: ApprovalIdentity, answer: { answers: Record<string, { answers: string[] }> }) => Promise<void>;
  }): Promise<"delivered" | "rejected" | "uncertain"> {
    const entry = this.#messages.get(input.replyToMessageId);
    if (!entry || entry.actor.userId !== input.actor.userId || entry.actor.chatId !== input.actor.chatId) return "rejected";
    const result = await this.state.answer({ ...input, token: entry.token });
    if (result !== "rejected") this.#messages.delete(input.replyToMessageId);
    return result;
  }
}
