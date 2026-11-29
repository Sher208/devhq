export type TelegramActor = {
  userId: number | undefined;
  chatId: number | undefined;
  chatType: string | undefined;
};

export type TelegramAllowlist = {
  userIds: ReadonlySet<number>;
  chatIds: ReadonlySet<number>;
};

export function parseIdList(value: string | undefined, name: string): ReadonlySet<number> {
  if (!value || !value.trim()) throw new Error(`${name} must contain at least one ID`);
  const ids = value.split(",").map((raw) => {
    const trimmed = raw.trim();
    if (!/^-?[1-9]\d*$/.test(trimmed)) throw new Error(`${name} contains an invalid ID`);
    const id = Number(trimmed);
    if (!Number.isSafeInteger(id)) throw new Error(`${name} contains an invalid ID`);
    return id;
  });
  return new Set(ids);
}

export function isAllowedActor(actor: TelegramActor, allowlist: TelegramAllowlist): boolean {
  return actor.chatType === "private" &&
    actor.userId !== undefined &&
    actor.chatId !== undefined &&
    allowlist.userIds.has(actor.userId) &&
    allowlist.chatIds.has(actor.chatId);
}
