import { GuildSettings, EconomyUser, Warning, Giveaway, SnipedMessage } from "./types.js";

const guildSettings = new Map<string, GuildSettings>();
const economyUsers = new Map<string, EconomyUser>();
const warnings = new Map<string, Warning[]>();
const giveaways = new Map<string, Giveaway>();
const sniped = new Map<string, SnipedMessage>();
const voicemasterChannels = new Map<string, string>();

export function getGuildSettings(guildId: string): GuildSettings {
  if (!guildSettings.has(guildId)) {
    guildSettings.set(guildId, { guildId, prefix: "," });
  }
  return guildSettings.get(guildId)!;
}

export function setGuildSettings(guildId: string, settings: Partial<GuildSettings>): void {
  const current = getGuildSettings(guildId);
  guildSettings.set(guildId, { ...current, ...settings });
}

export function getEconomyUser(userId: string, guildId: string): EconomyUser {
  const key = `${guildId}:${userId}`;
  if (!economyUsers.has(key)) {
    economyUsers.set(key, { userId, guildId, balance: 0, bank: 0 });
  }
  return economyUsers.get(key)!;
}

export function setEconomyUser(userId: string, guildId: string, data: Partial<EconomyUser>): void {
  const key = `${guildId}:${userId}`;
  const current = getEconomyUser(userId, guildId);
  economyUsers.set(key, { ...current, ...data });
}

export function getTopUsers(guildId: string, limit = 10): EconomyUser[] {
  const users: EconomyUser[] = [];
  economyUsers.forEach((user) => {
    if (user.guildId === guildId) users.push(user);
  });
  return users
    .sort((a, b) => b.balance + b.bank - (a.balance + a.bank))
    .slice(0, limit);
}

export function addWarning(warning: Warning): void {
  const key = `${warning.guildId}:${warning.userId}`;
  const list = warnings.get(key) ?? [];
  list.push(warning);
  warnings.set(key, list);
}

export function getWarnings(userId: string, guildId: string): Warning[] {
  return warnings.get(`${guildId}:${userId}`) ?? [];
}

export function removeWarning(userId: string, guildId: string, warningId: string): boolean {
  const key = `${guildId}:${userId}`;
  const list = warnings.get(key) ?? [];
  const idx = list.findIndex((w) => w.id === warningId);
  if (idx === -1) return false;
  list.splice(idx, 1);
  warnings.set(key, list);
  return true;
}

export function clearWarnings(userId: string, guildId: string): number {
  const key = `${guildId}:${userId}`;
  const count = (warnings.get(key) ?? []).length;
  warnings.set(key, []);
  return count;
}

export function setGiveaway(giveaway: Giveaway): void {
  giveaways.set(`${giveaway.channelId}:${giveaway.messageId}`, giveaway);
}

export function getGiveaway(channelId: string, messageId: string): Giveaway | undefined {
  return giveaways.get(`${channelId}:${messageId}`);
}

export function getActiveGiveaways(guildId: string): Giveaway[] {
  const result: Giveaway[] = [];
  giveaways.forEach((g) => {
    if (g.guildId === guildId && !g.ended) result.push(g);
  });
  return result;
}

export function deleteGiveaway(channelId: string, messageId: string): void {
  giveaways.delete(`${channelId}:${messageId}`);
}

export function setSnipe(channelId: string, msg: SnipedMessage): void {
  sniped.set(channelId, msg);
}

export function getSnipe(channelId: string): SnipedMessage | undefined {
  return sniped.get(channelId);
}

export function addVoicemasterChannel(channelId: string, ownerId: string): void {
  voicemasterChannels.set(channelId, ownerId);
}

export function removeVoicemasterChannel(channelId: string): void {
  voicemasterChannels.delete(channelId);
}

export function isVoicemasterChannel(channelId: string): boolean {
  return voicemasterChannels.has(channelId);
}

export function getVoicemasterOwner(channelId: string): string | undefined {
  return voicemasterChannels.get(channelId);
}
