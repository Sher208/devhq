/** Shared by every input route targeting the same live session. */
export class SessionLock {
  readonly #active = new Set<string>();
  readonly #registered = new Set<string>();

  /** A lock instance must be scoped to one native connection. */
  register(identity: { threadId: string; turnId: string; itemId: string; rpcId: number | string }): void {
    const key = JSON.stringify([identity.threadId, identity.turnId, identity.itemId, identity.rpcId]);
    if (this.#registered.has(key)) throw new Error("Duplicate native request");
    this.#registered.add(key);
  }
  acquire(threadId: string): boolean {
    if (this.#active.has(threadId)) return false;
    this.#active.add(threadId);
    return true;
  }
  release(threadId: string): void { this.#active.delete(threadId); }
}
