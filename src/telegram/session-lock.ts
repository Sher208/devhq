/** Shared by every input route targeting the same live session. */
export class SessionLock {
  readonly #active = new Set<string>();
  acquire(threadId: string): boolean {
    if (this.#active.has(threadId)) return false;
    this.#active.add(threadId);
    return true;
  }
  release(threadId: string): void { this.#active.delete(threadId); }
}
