import { createInterface } from "node:readline";
import type { Readable, Writable } from "node:stream";

type JsonObject = Record<string, unknown>;
export type ServerRequest = { id: number | string; method: string; params: JsonObject };
export type ServerEvent = { method: string; params: JsonObject };

function object(value: unknown): JsonObject | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as JsonObject : undefined;
}

export class CodexJsonRpc {
  readonly #input: Readable;
  readonly #output: Writable;
  readonly #waiting = new Map<number, {
    resolve: (value: JsonObject) => void;
    reject: (error: Error) => void;
    timer: NodeJS.Timeout;
  }>();
  readonly #serverRequests = new Map<number | string, string | undefined>();
  #nextId = 1;
  #closed = false;
  onServerRequest?: (request: ServerRequest) => void;
  onEvent?: (event: ServerEvent) => void;

  constructor(input: Readable, output: Writable) {
    this.#input = input;
    this.#output = output;
    const lines = createInterface({ input, crlfDelay: Infinity });
    lines.on("line", (line) => this.#receive(line));
    lines.on("close", () => this.close());
    input.on("error", () => this.close());
    output.on("error", () => this.close());
  }

  async request(method: string, params: JsonObject = {}, timeoutMs = 30000): Promise<JsonObject> {
    if (this.#closed) throw new Error("Codex transport closed");
    const id = this.#nextId++;
    return new Promise<JsonObject>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.#waiting.delete(id);
        reject(new Error("Codex request timed out"));
      }, timeoutMs);
      this.#waiting.set(id, { resolve, reject, timer });
      this.#write({ id, method, params }).catch(() => {
        clearTimeout(timer);
        this.#waiting.delete(id);
        reject(new Error("Codex transport write failed"));
      });
    });
  }

  async notify(method: string, params?: JsonObject): Promise<void> {
    await this.#write(params ? { method, params } : { method });
  }

  async answer(id: number | string, result: JsonObject): Promise<boolean> {
    if (!this.#serverRequests.delete(id) || this.#closed) return false;
    await this.#write({ id, result });
    return true;
  }

  get hasOpenRequests(): boolean {
    return this.#serverRequests.size > 0;
  }

  hasOpenRequest(id: number | string): boolean {
    return this.#serverRequests.has(id);
  }

  close(): void {
    if (this.#closed) return;
    this.#closed = true;
    for (const pending of this.#waiting.values()) {
      clearTimeout(pending.timer);
      pending.reject(new Error("Codex transport closed"));
    }
    this.#waiting.clear();
    this.#serverRequests.clear();
    this.#input.destroy();
  }

  #receive(line: string): void {
    let message: JsonObject | undefined;
    try { message = object(JSON.parse(line)); } catch { return; }
    if (!message) return;
    const id = message.id;
    if ((typeof id === "number" || typeof id === "string") && typeof message.method === "string") {
      const params = object(message.params) ?? {};
      this.#serverRequests.set(id, typeof params.threadId === "string" ? params.threadId : undefined);
      this.onServerRequest?.({ id, method: message.method, params });
      return;
    }
    if (typeof id === "number") {
      const pending = this.#waiting.get(id);
      if (!pending) return;
      this.#waiting.delete(id);
      clearTimeout(pending.timer);
      const result = object(message.result);
      if (result) pending.resolve(result);
      else pending.reject(new Error("Codex request failed"));
      return;
    }
    if (typeof message.method === "string") {
      const params = object(message.params) ?? {};
      if (message.method === "serverRequest/resolved") {
        const requestId = params.requestId;
        if ((typeof requestId === "number" || typeof requestId === "string") &&
            this.#serverRequests.get(requestId) === params.threadId) {
          this.#serverRequests.delete(requestId);
        }
      }
      this.onEvent?.({ method: message.method, params });
    }
  }

  async #write(message: JsonObject): Promise<void> {
    if (this.#closed) throw new Error("Codex transport closed");
    await new Promise<void>((resolve, reject) => {
      this.#output.write(`${JSON.stringify(message)}\n`, (error) => {
        if (error) reject(new Error("Codex transport write failed"));
        else resolve();
      });
    });
  }
}
