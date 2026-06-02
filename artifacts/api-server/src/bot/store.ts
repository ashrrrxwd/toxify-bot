import { GuildSettings, EconomyUser, Warning, Giveaway, SnipedMessage, UserXP, MessageStat, VoiceSession } from "./types.js";

const FOURTEEN_DAYS = 14 * 24 * 60 * 60 * 1000;

const guildSettings = new Map<string, GuildSettings>();
const economyUsers = new Map<string, EconomyUser>();
const warnings = new Map<string, Warning[]>();
const giveaways = new Map<string, Giveaway>();
const sniped = new Map<string, SnipedMessage>();
const voicemasterChannels = new Map<string, string>();
const userXP = new Map<string, UserXP>();
const xpCooldown = new Map<string, number>();
const messageLogs = new Map<string, MessageStat[]>();
const voiceSessions = new Map<string, VoiceSession[]>();
const activeVoice = new Map<string, { channelId: string; startTime: number }>();

// ── Guild Settings ─────────────────────────────────────────────────────────

export function getGuildSettings(guildId: string): GuildSettings {
  if (!guildSettings.has(guildId)) {
    guildSettings.set(guildId, { guildId, prefix: "," });
  }
  return guildSettings.get(guildId)!;
}

export function setGuildSettings(guildId: string, settings: Partial<GuildSettings>): void {
  guildSettings.set(guildId, { ...getGuildSettings(guildId), ...settings });
}

// ── Economy ────────────────────────────────────────────────────────────────

export function getEconomyUser(userId: string, guildId: string): EconomyUser {
  const key = `${guildId}:${userId}`;
  if (!economyUsers.has(key)) economyUsers.set(key, { userId, guildId, balance: 0, bank: 0 });
  return economyUsers.get(key)!;
}

export function setEconomyUser(userId: string, guildId: string, data: Partial<EconomyUser>): void {
  economyUsers.set(`${guildId}:${userId}`, { ...getEconomyUser(userId, guildId), ...data });
}

export function getTopUsers(guildId: string, limit = 10): EconomyUser[] {
  const users: EconomyUser[] = [];
  economyUsers.forEach((u) => { if (u.guildId === guildId) users.push(u); });
  return users.sort((a, b) => (b.balance + b.bank) - (a.balance + a.bank)).slice(0, limit);
}

// ── Warnings ───────────────────────────────────────────────────────────────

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
  const idx = list.findIndex((w) => w.id.startsWith(warningId));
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

// ── Giveaways ──────────────────────────────────────────────────────────────

export function setGiveaway(giveaway: Giveaway): void {
  giveaways.set(`${giveaway.channelId}:${giveaway.messageId}`, giveaway);
}

export function getGiveaway(channelId: string, messageId: string): Giveaway | undefined {
  return giveaways.get(`${channelId}:${messageId}`);
}

export function getActiveGiveaways(guildId: string): Giveaway[] {
  const result: Giveaway[] = [];
  giveaways.forEach((g) => { if (g.guildId === guildId && !g.ended) result.push(g); });
  return result;
}

export function findGiveawayByMessageId(guildId: string, messageId: string): Giveaway | undefined {
  for (const g of giveaways.values()) {
    if (g.guildId === guildId && g.messageId === messageId) return g;
  }
  return undefined;
}

// ── Snipe ──────────────────────────────────────────────────────────────────

export function setSnipe(channelId: string, msg: SnipedMessage): void {
  sniped.set(channelId, msg);
}

export function getSnipe(channelId: string): SnipedMessage | undefined {
  return sniped.get(channelId);
}

// ── VoiceMaster ────────────────────────────────────────────────────────────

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

// ── XP / Leveling ──────────────────────────────────────────────────────────

export function xpForLevel(level: number): number {
  return 5 * level * level + 50 * level + 100;
}

export function getLevelFromXP(totalXp: number): number {
  let level = 0;
  let accumulated = 0;
  while (accumulated + xpForLevel(level) <= totalXp) {
    accumulated += xpForLevel(level);
    level++;
  }
  return level;
}

export function getXpProgress(totalXp: number): { level: number; currentXp: number; neededXp: number } {
  let level = 0;
  let accumulated = 0;
  while (accumulated + xpForLevel(level) <= totalXp) {
    accumulated += xpForLevel(level);
    level++;
  }
  return { level, currentXp: totalXp - accumulated, neededXp: xpForLevel(level) };
}

export function getUserXP(userId: string, guildId: string): UserXP {
  const key = `${guildId}:${userId}`;
  if (!userXP.has(key)) userXP.set(key, { userId, guildId, xp: 0, level: 0 });
  return userXP.get(key)!;
}

export function addXP(userId: string, guildId: string, amount: number): { leveledUp: boolean; oldLevel: number; newLevel: number } {
  const key = `${guildId}:${userId}`;
  const user = getUserXP(userId, guildId);
  const oldLevel = getLevelFromXP(user.xp);
  const newXp = user.xp + amount;
  const newLevel = getLevelFromXP(newXp);
  userXP.set(key, { ...user, xp: newXp, level: newLevel });
  return { leveledUp: newLevel > oldLevel, oldLevel, newLevel };
}

export function isOnXPCooldown(userId: string, guildId: string): boolean {
  const key = `${guildId}:${userId}`;
  const last = xpCooldown.get(key) ?? 0;
  return Date.now() - last < 60_000;
}

export function setXPCooldown(userId: string, guildId: string): void {
  xpCooldown.set(`${guildId}:${userId}`, Date.now());
}

export function getXPLeaderboard(guildId: string, limit = 10): UserXP[] {
  const list: UserXP[] = [];
  userXP.forEach((u) => { if (u.guildId === guildId) list.push(u); });
  return list.sort((a, b) => b.xp - a.xp).slice(0, limit);
}

// ── Message Stats ──────────────────────────────────────────────────────────

export function logMessage(userId: string, guildId: string, channelId: string): void {
  const key = `${guildId}:${userId}`;
  const logs = (messageLogs.get(key) ?? []).filter((m) => Date.now() - m.timestamp < FOURTEEN_DAYS);
  logs.push({ timestamp: Date.now(), channelId });
  messageLogs.set(key, logs);
}

export function getMessageStats(userId: string, guildId: string): {
  day1: number; day7: number; day14: number;
  topChannels: { channelId: string; count: number }[];
  totalAll: number;
} {
  const key = `${guildId}:${userId}`;
  const logs = (messageLogs.get(key) ?? []).filter((m) => Date.now() - m.timestamp < FOURTEEN_DAYS);
  const now = Date.now();
  const day1 = logs.filter((m) => now - m.timestamp < 86_400_000).length;
  const day7 = logs.filter((m) => now - m.timestamp < 7 * 86_400_000).length;
  const day14 = logs.length;

  const channelMap = new Map<string, number>();
  logs.forEach((m) => channelMap.set(m.channelId, (channelMap.get(m.channelId) ?? 0) + 1));
  const topChannels = [...channelMap.entries()]
    .map(([channelId, count]) => ({ channelId, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);

  return { day1, day7, day14, topChannels, totalAll: logs.length };
}

export function getMessageRank(userId: string, guildId: string): number {
  const userCount = getMessageStats(userId, guildId).day14;
  let rank = 1;
  messageLogs.forEach((_, key) => {
    if (!key.startsWith(guildId + ":")) return;
    const uid = key.slice(guildId.length + 1);
    if (uid === userId) return;
    const count = getMessageStats(uid, guildId).day14;
    if (count > userCount) rank++;
  });
  return rank;
}

export function getTopMessageUsers(guildId: string, limit = 10): { userId: string; count: number }[] {
  const seen = new Map<string, number>();
  messageLogs.forEach((_, key) => {
    if (!key.startsWith(guildId + ":")) return;
    const uid = key.slice(guildId.length + 1);
    seen.set(uid, getMessageStats(uid, guildId).day14);
  });
  return [...seen.entries()]
    .map(([userId, count]) => ({ userId, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

// ── Voice Stats ────────────────────────────────────────────────────────────

export function voiceJoin(userId: string, guildId: string, channelId: string): void {
  activeVoice.set(`${guildId}:${userId}`, { channelId, startTime: Date.now() });
}

export function voiceLeave(userId: string, guildId: string): void {
  const key = `${guildId}:${userId}`;
  const session = activeVoice.get(key);
  if (!session) return;
  activeVoice.delete(key);
  const durationMs = Date.now() - session.startTime;
  if (durationMs < 5000) return;
  const existing = (voiceSessions.get(key) ?? []).filter((s) => Date.now() - s.endTime < FOURTEEN_DAYS);
  existing.push({ startTime: session.startTime, endTime: Date.now(), durationMs, channelId: session.channelId });
  voiceSessions.set(key, existing);
}

export function getVoiceStats(userId: string, guildId: string): { day1: number; day7: number; day14: number } {
  const key = `${guildId}:${userId}`;
  const sessions = (voiceSessions.get(key) ?? []).filter((s) => Date.now() - s.endTime < FOURTEEN_DAYS);

  const active = activeVoice.get(key);
  const activeMs = active ? Date.now() - active.startTime : 0;

  const now = Date.now();
  const day1 = sessions.filter((s) => now - s.endTime < 86_400_000).reduce((a, s) => a + s.durationMs, 0) + (active && now - active.startTime < 86_400_000 ? activeMs : 0);
  const day7 = sessions.filter((s) => now - s.endTime < 7 * 86_400_000).reduce((a, s) => a + s.durationMs, 0) + (active && now - active.startTime < 7 * 86_400_000 ? activeMs : 0);
  const day14 = sessions.reduce((a, s) => a + s.durationMs, 0) + activeMs;

  return { day1, day7, day14 };
}

export function getVoiceRank(userId: string, guildId: string): number {
  const userTime = getVoiceStats(userId, guildId).day14;
  if (userTime === 0) return 0;
  let rank = 1;
  voiceSessions.forEach((_, key) => {
    if (!key.startsWith(guildId + ":")) return;
    const uid = key.slice(guildId.length + 1);
    if (uid === userId) return;
    if (getVoiceStats(uid, guildId).day14 > userTime) rank++;
  });
  return rank;
}

export function getMessageDailyHistory(userId: string, guildId: string, days = 14): number[] {
  const key = `${guildId}:${userId}`;
  const logs = messageLogs.get(key) ?? [];
  const result = new Array(days).fill(0);
  const now = Date.now();
  logs.forEach((m) => {
    const dayIndex = Math.floor((now - m.timestamp) / 86_400_000);
    if (dayIndex >= 0 && dayIndex < days) result[days - 1 - dayIndex]++;
  });
  return result;
}

export function getVoiceDailyHistory(userId: string, guildId: string, days = 14): number[] {
  const key = `${guildId}:${userId}`;
  const sessions = (voiceSessions.get(key) ?? []);
  const result = new Array(days).fill(0);
  const now = Date.now();
  sessions.forEach((s) => {
    const dayIndex = Math.floor((now - s.endTime) / 86_400_000);
    if (dayIndex >= 0 && dayIndex < days) result[days - 1 - dayIndex] += s.durationMs / 3_600_000;
  });
  const active = activeVoice.get(key);
  if (active) result[days - 1] += (now - active.startTime) / 3_600_000;
  return result;
}

// ── AFK ────────────────────────────────────────────────────────────────────

const afkUsers = new Map<string, { reason: string; setAt: number }>();

export function setAFK(userId: string, guildId: string, reason: string): void {
  afkUsers.set(`${guildId}:${userId}`, { reason, setAt: Date.now() });
}

export function getAFK(userId: string, guildId: string): { reason: string; setAt: number } | undefined {
  return afkUsers.get(`${guildId}:${userId}`);
}

export function clearAFK(userId: string, guildId: string): void {
  afkUsers.delete(`${guildId}:${userId}`);
}

// ── Custom Commands ─────────────────────────────────────────────────────────

const customCommands = new Map<string, Map<string, string>>();

export function getCustomCommand(guildId: string, name: string): string | undefined {
  return customCommands.get(guildId)?.get(name.toLowerCase());
}

export function setCustomCommand(guildId: string, name: string, response: string): void {
  if (!customCommands.has(guildId)) customCommands.set(guildId, new Map());
  customCommands.get(guildId)!.set(name.toLowerCase(), response);
}

export function deleteCustomCommand(guildId: string, name: string): boolean {
  return customCommands.get(guildId)?.delete(name.toLowerCase()) ?? false;
}

export function listCustomCommands(guildId: string): string[] {
  return [...(customCommands.get(guildId)?.keys() ?? [])];
}

// ── Shop & Inventory ────────────────────────────────────────────────────────

export interface ShopItem {
  id: string;
  name: string;
  emoji: string;
  price: number;
  description: string;
}

export const SHOP_ITEMS: ShopItem[] = [
  { id: "fishing_rod", name: "Fishing Rod", emoji: "🎣", price: 500, description: "Use `,fish` to catch coins" },
  { id: "shovel", name: "Shovel", emoji: "⛏️", price: 800, description: "Use `,dig` to find treasure" },
  { id: "laptop", name: "Laptop", emoji: "💻", price: 2000, description: "Boosts `,work` earnings by 50%" },
  { id: "shield", name: "Shield", emoji: "🛡️", price: 1500, description: "Protects you from `,rob` attempts" },
  { id: "lucky_coin", name: "Lucky Coin", emoji: "🍀", price: 3000, description: "Boosts `,coinflip` win rate to 55%" },
  { id: "vip_pass", name: "VIP Pass", emoji: "⭐", price: 10000, description: "Exclusive flex item" },
];

const inventories = new Map<string, Map<string, number>>();

export function getInventory(userId: string, guildId: string): Map<string, number> {
  const key = `${guildId}:${userId}`;
  if (!inventories.has(key)) inventories.set(key, new Map());
  return inventories.get(key)!;
}

export function addInventoryItem(userId: string, guildId: string, itemId: string): void {
  const inv = getInventory(userId, guildId);
  inv.set(itemId, (inv.get(itemId) ?? 0) + 1);
}

export function hasInventoryItem(userId: string, guildId: string, itemId: string): boolean {
  return (getInventory(userId, guildId).get(itemId) ?? 0) > 0;
}

// ── TicTacToe ────────────────────────────────────────────────────────────────

export interface TTTGame {
  board: (null | "X" | "O")[];
  playerX: string;
  playerO: string;
  currentTurn: "X" | "O";
  guildId: string;
}

const tttGames = new Map<string, TTTGame>();

export function createTTTGame(messageId: string, playerX: string, playerO: string, guildId: string): TTTGame {
  const game: TTTGame = { board: new Array(9).fill(null), playerX, playerO, currentTurn: "X", guildId };
  tttGames.set(messageId, game);
  return game;
}

export function getTTTGame(messageId: string): TTTGame | undefined {
  return tttGames.get(messageId);
}

export function updateTTTGame(messageId: string, game: TTTGame): void {
  tttGames.set(messageId, game);
}

export function deleteTTTGame(messageId: string): void {
  tttGames.delete(messageId);
}

// ── Blackjack ────────────────────────────────────────────────────────────────

export interface BlackjackGame {
  userId: string;
  guildId: string;
  bet: number;
  playerHand: string[];
  dealerHand: string[];
  deck: string[];
}

const bjGames = new Map<string, BlackjackGame>(); // key: messageId

export function createBJGame(messageId: string, game: BlackjackGame): void {
  bjGames.set(messageId, game);
}

export function getBJGame(messageId: string): BlackjackGame | undefined {
  return bjGames.get(messageId);
}

export function deleteBJGame(messageId: string): void {
  bjGames.delete(messageId);
}
