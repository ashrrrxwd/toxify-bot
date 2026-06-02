import { GuildSettings, EconomyUser, Warning, Giveaway, SnipedMessage, UserXP, MessageStat, VoiceSession, EditedMessage, Reminder, ReactionRolePanel, Ticket } from "./types.js";

const FOURTEEN_DAYS = 14 * 24 * 60 * 60 * 1000;

const guildSettings = new Map<string, GuildSettings>();
const economyUsers = new Map<string, EconomyUser>();
const warnings = new Map<string, Warning[]>();
const giveaways = new Map<string, Giveaway>();
const sniped = new Map<string, SnipedMessage>();
const voicemasterChannels = new Map<string, string>();
const voicemasterBans = new Map<string, Set<string>>(); // channelId → banned userIds
const userXP = new Map<string, UserXP>();
const xpCooldown = new Map<string, number>();
const messageLogs = new Map<string, MessageStat[]>();
const voiceSessions = new Map<string, VoiceSession[]>();
const activeVoice = new Map<string, { channelId: string; startTime: number }>();
const boosterRoles = new Map<string, string>(); // `${guildId}:${userId}` → roleId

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

// ── Booster custom roles ─────────────────────────────────────────────────────

export function getBoosterRole(guildId: string, userId: string): string | undefined {
  return boosterRoles.get(`${guildId}:${userId}`);
}

export function setBoosterRole(guildId: string, userId: string, roleId: string): void {
  boosterRoles.set(`${guildId}:${userId}`, roleId);
}

export function deleteBoosterRole(guildId: string, userId: string): void {
  boosterRoles.delete(`${guildId}:${userId}`);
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

export function clearSnipe(channelId: string): boolean {
  return sniped.delete(channelId);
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

export function addVcBan(channelId: string, userId: string): void {
  if (!voicemasterBans.has(channelId)) voicemasterBans.set(channelId, new Set());
  voicemasterBans.get(channelId)!.add(userId);
}

export function removeVcBan(channelId: string, userId: string): boolean {
  return voicemasterBans.get(channelId)?.delete(userId) ?? false;
}

export function getVcBans(channelId: string): string[] {
  return [...(voicemasterBans.get(channelId) ?? [])];
}

export function clearVcBans(channelId: string): void {
  voicemasterBans.delete(channelId);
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

// Re-syncs in-progress voice sessions with reality after a restart. `present`
// maps `${guildId}:${userId}` → channelId for every non-bot member currently in
// a voice channel. Members who were being tracked but have since left (or moved)
// get their session closed; members now in voice who aren't tracked start a new
// session. Members still in the same channel keep their original startTime so the
// session continues seamlessly across the restart.
export function reconcileActiveVoice(present: Map<string, string>): void {
  for (const [key, session] of [...activeVoice.entries()]) {
    if (present.get(key) !== session.channelId) {
      const [guildId, userId] = key.split(":");
      voiceLeave(userId, guildId);
    }
  }
  for (const [key, channelId] of present) {
    if (!activeVoice.has(key)) {
      const [guildId, userId] = key.split(":");
      voiceJoin(userId, guildId, channelId);
    }
  }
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

// ── Animals ───────────────────────────────────────────────────────────────

export type AnimalRarity = "common" | "uncommon" | "rare" | "epic" | "legendary";

export interface Animal {
  id: string;
  name: string;
  emoji: string;
  rarity: AnimalRarity;
  value: number;
}

export const ANIMALS: Animal[] = [
  { id: "rat",      name: "Rat",      emoji: "🐀", rarity: "common",    value: 15  },
  { id: "snail",    name: "Snail",    emoji: "🐌", rarity: "common",    value: 20  },
  { id: "fish",     name: "Fish",     emoji: "🐟", rarity: "common",    value: 22  },
  { id: "spider",   name: "Spider",   emoji: "🕷️",  rarity: "common",    value: 18  },
  { id: "bunny",    name: "Bunny",    emoji: "🐇", rarity: "uncommon",  value: 60  },
  { id: "hamster",  name: "Hamster",  emoji: "🐹", rarity: "uncommon",  value: 65  },
  { id: "chicken",  name: "Chicken",  emoji: "🐓", rarity: "uncommon",  value: 70  },
  { id: "lizard",   name: "Lizard",   emoji: "🦎", rarity: "uncommon",  value: 75  },
  { id: "duck",     name: "Duck",     emoji: "🦆", rarity: "rare",      value: 150 },
  { id: "turtle",   name: "Turtle",   emoji: "🐢", rarity: "rare",      value: 165 },
  { id: "hedgehog", name: "Hedgehog", emoji: "🦔", rarity: "rare",      value: 180 },
  { id: "owl",      name: "Owl",      emoji: "🦉", rarity: "rare",      value: 200 },
  { id: "fox",      name: "Fox",      emoji: "🦊", rarity: "epic",      value: 450 },
  { id: "deer",     name: "Deer",     emoji: "🦌", rarity: "epic",      value: 480 },
  { id: "raccoon",  name: "Raccoon",  emoji: "🦝", rarity: "epic",      value: 510 },
  { id: "wolf",     name: "Wolf",     emoji: "🐺", rarity: "epic",      value: 550 },
  { id: "dragon",   name: "Dragon",   emoji: "🐉", rarity: "legendary", value: 1800 },
  { id: "lion",     name: "Lion",     emoji: "🦁", rarity: "legendary", value: 2000 },
  { id: "tiger",    name: "Tiger",    emoji: "🐯", rarity: "legendary", value: 2200 },
  { id: "unicorn",  name: "Unicorn",  emoji: "🦄", rarity: "legendary", value: 2500 },
];

const RARITY_WEIGHTS: Record<AnimalRarity, number> = {
  common: 50, uncommon: 25, rare: 14, epic: 8, legendary: 3,
};

export function rollAnimal(allowedRarities?: AnimalRarity[]): Animal {
  const pool = ANIMALS.filter((a) => !allowedRarities || allowedRarities.includes(a.rarity));
  const totalWeight = pool.reduce((s, a) => s + RARITY_WEIGHTS[a.rarity], 0);
  let roll = Math.random() * totalWeight;
  for (const a of pool) {
    roll -= RARITY_WEIGHTS[a.rarity];
    if (roll <= 0) return a;
  }
  return pool[pool.length - 1];
}

export function getAnimalById(id: string): Animal | undefined {
  return ANIMALS.find((a) => a.id === id);
}

const huntCooldowns = new Map<string, number>();

export function isOnHuntCooldown(userId: string, guildId: string): boolean {
  return Date.now() - (huntCooldowns.get(`${guildId}:${userId}`) ?? 0) < 30_000;
}

export function getHuntCooldownMs(userId: string, guildId: string): number {
  const last = huntCooldowns.get(`${guildId}:${userId}`) ?? 0;
  return Math.max(0, 30_000 - (Date.now() - last));
}

export function setHuntCooldown(userId: string, guildId: string): void {
  huntCooldowns.set(`${guildId}:${userId}`, Date.now());
}

export function addAnimal(userId: string, guildId: string, animalId: string): void {
  const inv = getInventory(userId, guildId);
  const key = `animal:${animalId}`;
  inv.set(key, (inv.get(key) ?? 0) + 1);
}

export function getAnimals(userId: string, guildId: string): Map<string, { animal: Animal; count: number }> {
  const inv = getInventory(userId, guildId);
  const result = new Map<string, { animal: Animal; count: number }>();
  inv.forEach((count, key) => {
    if (!key.startsWith("animal:")) return;
    const id = key.slice(7);
    const animal = getAnimalById(id);
    if (animal) result.set(id, { animal, count });
  });
  return result;
}

export function removeAnimals(userId: string, guildId: string, animalId?: string): number {
  const inv = getInventory(userId, guildId);
  let coinsEarned = 0;
  if (animalId) {
    const key = `animal:${animalId}`;
    const count = inv.get(key) ?? 0;
    const animal = getAnimalById(animalId);
    if (count > 0 && animal) {
      coinsEarned = animal.value * count;
      inv.delete(key);
    }
  } else {
    inv.forEach((count, key) => {
      if (!key.startsWith("animal:")) return;
      const animal = getAnimalById(key.slice(7));
      if (animal) coinsEarned += animal.value * count;
    });
    [...inv.keys()].filter((k) => k.startsWith("animal:")).forEach((k) => inv.delete(k));
  }
  return coinsEarned;
}

// ── Cases ─────────────────────────────────────────────────────────────────

export interface CaseReward {
  type: "coins" | "animal";
  minCoins?: number;
  maxCoins?: number;
  animalRarities?: AnimalRarity[];
  weight: number;
}

export interface CaseType {
  id: string;
  name: string;
  emoji: string;
  shopPrice: number | null;
  color: number;
  rewards: CaseReward[];
}

export const CASE_TYPES: CaseType[] = [
  {
    id: "common_case", name: "Common Case", emoji: "📦", shopPrice: 250, color: 0x95a5a6,
    rewards: [
      { type: "coins",  minCoins: 100,  maxCoins: 500,  weight: 40 },
      { type: "animal", animalRarities: ["common"],    weight: 38 },
      { type: "animal", animalRarities: ["uncommon"],  weight: 18 },
      { type: "animal", animalRarities: ["rare"],      weight: 4  },
    ],
  },
  {
    id: "rare_case", name: "Rare Case", emoji: "🎁", shopPrice: 1000, color: 0x3498db,
    rewards: [
      { type: "coins",  minCoins: 500,   maxCoins: 2500, weight: 30 },
      { type: "animal", animalRarities: ["uncommon"],   weight: 33 },
      { type: "animal", animalRarities: ["rare"],       weight: 25 },
      { type: "animal", animalRarities: ["epic"],       weight: 12 },
    ],
  },
  {
    id: "epic_case", name: "Epic Case", emoji: "🔮", shopPrice: 3500, color: 0x9b59b6,
    rewards: [
      { type: "coins",  minCoins: 1500,  maxCoins: 8000, weight: 22 },
      { type: "animal", animalRarities: ["rare"],        weight: 33 },
      { type: "animal", animalRarities: ["epic"],        weight: 30 },
      { type: "animal", animalRarities: ["legendary"],   weight: 15 },
    ],
  },
  {
    id: "legendary_case", name: "Legendary Case", emoji: "🌟", shopPrice: null, color: 0xf1c40f,
    rewards: [
      { type: "coins",  minCoins: 5000,  maxCoins: 20000, weight: 20 },
      { type: "coins",  minCoins: 15000, maxCoins: 50000, weight: 8  },
      { type: "animal", animalRarities: ["epic"],         weight: 30 },
      { type: "animal", animalRarities: ["legendary"],    weight: 42 },
    ],
  },
];

export function getCaseTypeById(id: string): CaseType | undefined {
  return CASE_TYPES.find((c) => c.id === id);
}

export function rollCaseReward(caseType: CaseType): { type: "coins"; amount: number } | { type: "animal"; animal: Animal } {
  const total = caseType.rewards.reduce((s, r) => s + r.weight, 0);
  let roll = Math.random() * total;
  for (const r of caseType.rewards) {
    roll -= r.weight;
    if (roll <= 0) {
      if (r.type === "coins") {
        const min = r.minCoins ?? 0;
        const max = r.maxCoins ?? min;
        return { type: "coins", amount: Math.floor(Math.random() * (max - min + 1)) + min };
      } else {
        return { type: "animal", animal: rollAnimal(r.animalRarities) };
      }
    }
  }
  return { type: "coins", amount: 100 };
}

export function addCase(userId: string, guildId: string, caseId: string, qty = 1): void {
  const inv = getInventory(userId, guildId);
  const key = `case:${caseId}`;
  inv.set(key, (inv.get(key) ?? 0) + qty);
}

export function getCasesInv(userId: string, guildId: string): Map<string, { caseType: CaseType; count: number }> {
  const inv = getInventory(userId, guildId);
  const result = new Map<string, { caseType: CaseType; count: number }>();
  inv.forEach((count, key) => {
    if (!key.startsWith("case:")) return;
    const id = key.slice(5);
    const ct = getCaseTypeById(id);
    if (ct) result.set(id, { caseType: ct, count });
  });
  return result;
}

export function removeCase(userId: string, guildId: string, caseId: string): boolean {
  const inv = getInventory(userId, guildId);
  const key = `case:${caseId}`;
  const count = inv.get(key) ?? 0;
  if (count <= 0) return false;
  if (count === 1) inv.delete(key);
  else inv.set(key, count - 1);
  return true;
}

export function getLevelUpCaseRewards(level: number): { caseId: string; qty: number }[] {
  if (level % 5 !== 0) return [];
  const rewards: { caseId: string; qty: number }[] = [];
  rewards.push({ caseId: "common_case", qty: 1 });
  if (level % 10 === 0) rewards.push({ caseId: "rare_case", qty: 1 });
  if (level % 25 === 0) rewards.push({ caseId: "epic_case", qty: 1 });
  if (level % 50 === 0) rewards.push({ caseId: "legendary_case", qty: 1 });
  return rewards;
}

// ── Battles ───────────────────────────────────────────────────────────────

export interface PendingBattle {
  challengerId: string;
  targetId: string;
  guildId: string;
  bet: number;
  expiresAt: number;
}

const pendingBattles = new Map<string, PendingBattle>(); // key: `${guildId}:${challengerId}`

export function setPendingBattle(battle: PendingBattle): void {
  pendingBattles.set(`${battle.guildId}:${battle.challengerId}`, battle);
}

export function getPendingBattle(guildId: string, challengerId: string): PendingBattle | undefined {
  const b = pendingBattles.get(`${guildId}:${challengerId}`);
  if (b && b.expiresAt < Date.now()) { pendingBattles.delete(`${guildId}:${challengerId}`); return undefined; }
  return b;
}

export function findBattleByTarget(guildId: string, targetId: string): PendingBattle | undefined {
  for (const [, b] of pendingBattles) {
    if (b.guildId === guildId && b.targetId === targetId) {
      if (b.expiresAt < Date.now()) { pendingBattles.delete(`${b.guildId}:${b.challengerId}`); return undefined; }
      return b;
    }
  }
  return undefined;
}

export function deletePendingBattle(guildId: string, challengerId: string): void {
  pendingBattles.delete(`${guildId}:${challengerId}`);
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
  { id: "fishing_rod", name: "Fishing Rod", emoji: "🎣",  price: 500,   description: "Use `,fish` to catch coins" },
  { id: "shovel",      name: "Shovel",      emoji: "⛏️",  price: 800,   description: "Use `,dig` to find treasure" },
  { id: "laptop",      name: "Laptop",      emoji: "💻",  price: 2000,  description: "Boosts `,work` earnings by 50%" },
  { id: "shield",      name: "Shield",      emoji: "🛡️",  price: 1500,  description: "Protects you from `,rob` attempts" },
  { id: "lucky_coin",  name: "Lucky Coin",  emoji: "🍀",  price: 3000,  description: "Boosts `,coinflip` win rate & hunt drops" },
  { id: "vip_pass",    name: "VIP Pass",    emoji: "⭐",  price: 10000, description: "Exclusive flex item" },
  { id: "common_case", name: "Common Case", emoji: "📦",  price: 250,   description: "Open for a random animal or coins" },
  { id: "rare_case",   name: "Rare Case",   emoji: "🎁",  price: 1000,  description: "Better rewards inside" },
  { id: "epic_case",   name: "Epic Case",   emoji: "🔮",  price: 3500,  description: "High-tier animals and coins" },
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

// ── Edit Snipe ─────────────────────────────────────────────────────────────

const editSniped = new Map<string, EditedMessage>();

export function setEditSnipe(channelId: string, msg: EditedMessage): void {
  editSniped.set(channelId, msg);
}

export function getEditSnipe(channelId: string): EditedMessage | undefined {
  return editSniped.get(channelId);
}

export function clearEditSnipe(channelId: string): boolean {
  return editSniped.delete(channelId);
}

// ── Reminders ──────────────────────────────────────────────────────────────

const reminders = new Map<string, Reminder>();
const reminderTimers = new Map<string, ReturnType<typeof setTimeout>>();
let reminderCallback: ((r: Reminder) => void) | null = null;

export function setReminderCallback(cb: (r: Reminder) => void): void {
  reminderCallback = cb;
}

export function addReminder(r: Reminder): void {
  reminders.set(r.id, r);
  const delay = Math.max(0, r.remindAt - Date.now());
  const timer = setTimeout(() => {
    reminders.delete(r.id);
    reminderTimers.delete(r.id);
    if (reminderCallback) reminderCallback(r);
  }, delay);
  reminderTimers.set(r.id, timer);
}

export function getReminders(userId: string, guildId: string): Reminder[] {
  return [...reminders.values()].filter((r) => r.userId === userId && r.guildId === guildId);
}

export function deleteReminder(id: string, userId: string): boolean {
  const r = reminders.get(id);
  if (!r || r.userId !== userId) return false;
  reminders.delete(id);
  const t = reminderTimers.get(id);
  if (t) { clearTimeout(t); reminderTimers.delete(id); }
  return true;
}

// ── Starboard ──────────────────────────────────────────────────────────────

// key: `${guildId}:${messageId}` → Set of userIds who starred
const starboardStars = new Map<string, Set<string>>();
// key: `${guildId}:${messageId}` → starboard messageId (to avoid duplicates)
const starboardPosted = new Map<string, string>();

export function addStar(guildId: string, messageId: string, userId: string): number {
  const key = `${guildId}:${messageId}`;
  if (!starboardStars.has(key)) starboardStars.set(key, new Set());
  starboardStars.get(key)!.add(userId);
  return starboardStars.get(key)!.size;
}

export function removeStar(guildId: string, messageId: string, userId: string): number {
  const key = `${guildId}:${messageId}`;
  starboardStars.get(key)?.delete(userId);
  return starboardStars.get(key)?.size ?? 0;
}

export function getStarCount(guildId: string, messageId: string): number {
  return starboardStars.get(`${guildId}:${messageId}`)?.size ?? 0;
}

export function getStarboardPosted(guildId: string, messageId: string): string | undefined {
  return starboardPosted.get(`${guildId}:${messageId}`);
}

export function setStarboardPosted(guildId: string, messageId: string, starboardMsgId: string): void {
  starboardPosted.set(`${guildId}:${messageId}`, starboardMsgId);
}

// ── Reaction Role Panels ───────────────────────────────────────────────────

const reactionRolePanels = new Map<string, ReactionRolePanel>();

export function setReactionRolePanel(guildId: string, messageId: string, panel: ReactionRolePanel): void {
  reactionRolePanels.set(`${guildId}:${messageId}`, panel);
}

export function getReactionRolePanel(guildId: string, messageId: string): ReactionRolePanel | undefined {
  return reactionRolePanels.get(`${guildId}:${messageId}`);
}

export function deleteReactionRolePanel(guildId: string, messageId: string): boolean {
  return reactionRolePanels.delete(`${guildId}:${messageId}`);
}

export function getGuildReactionRolePanels(guildId: string): ReactionRolePanel[] {
  return [...reactionRolePanels.entries()]
    .filter(([k]) => k.startsWith(`${guildId}:`))
    .map(([, v]) => v);
}

// ── Tickets ────────────────────────────────────────────────────────────────

const tickets = new Map<string, Ticket>(); // key: channelId
let ticketCounter = new Map<string, number>(); // key: guildId -> count

export function createTicket(t: Ticket): void {
  tickets.set(t.channelId, t);
  ticketCounter.set(t.guildId, (ticketCounter.get(t.guildId) ?? 0) + 1);
}

export function getTicket(channelId: string): Ticket | undefined {
  return tickets.get(channelId);
}

export function updateTicket(channelId: string, changes: Partial<Ticket>): void {
  const t = tickets.get(channelId);
  if (t) tickets.set(channelId, { ...t, ...changes });
}

export function deleteTicket(channelId: string): void {
  tickets.delete(channelId);
}

export function getGuildTickets(guildId: string, openOnly = false): Ticket[] {
  return [...tickets.values()].filter((t) => t.guildId === guildId && (!openOnly || !t.closed));
}

export function getTicketNumber(guildId: string): number {
  return ticketCounter.get(guildId) ?? 0;
}

// ── Anti-Raid Tracking ─────────────────────────────────────────────────────

const antiRaidJoins = new Map<string, number[]>(); // guildId -> join timestamps

export function recordJoin(guildId: string): number[] {
  const now = Date.now();
  const joins = (antiRaidJoins.get(guildId) ?? []).filter((t) => now - t < 10_000);
  joins.push(now);
  antiRaidJoins.set(guildId, joins);
  return joins;
}

// ── Automod Spam Tracking ──────────────────────────────────────────────────

const spamTracker = new Map<string, { count: number; resetAt: number }>();

export function trackSpam(guildId: string, userId: string): number {
  const key = `${guildId}:${userId}`;
  const now = Date.now();
  const entry = spamTracker.get(key);
  if (!entry || now > entry.resetAt) {
    spamTracker.set(key, { count: 1, resetAt: now + 5000 });
    return 1;
  }
  entry.count++;
  return entry.count;
}

// ── Persistence (snapshot serialization) ─────────────────────────────────────
// Only durable data is persisted. Ephemeral runtime state (cooldowns, in-progress
// games, rolling anti-raid/spam windows, last-deleted snipes) and timer-bound
// features (giveaways, reminders) are intentionally excluded — restoring those
// without re-arming their setTimeout handlers would create zombie entries.

type Entries<V> = [string, V][];

function mapEntries<V>(m: Map<string, V>): Entries<V> {
  return [...m.entries()];
}
function setMapEntries(m: Map<string, Set<string>>): Entries<string[]> {
  return [...m.entries()].map(([k, v]) => [k, [...v]] as [string, string[]]);
}
function nestedMapEntries<V>(m: Map<string, Map<string, V>>): Entries<Entries<V>> {
  return [...m.entries()].map(([k, v]) => [k, [...v.entries()]] as [string, Entries<V>]);
}

function loadMap<V>(m: Map<string, V>, e: Entries<V> | undefined): void {
  if (!e) return;
  m.clear();
  for (const [k, v] of e) m.set(k, v);
}
function loadSetMap(m: Map<string, Set<string>>, e: Entries<string[]> | undefined): void {
  if (!e) return;
  m.clear();
  for (const [k, v] of e) m.set(k, new Set(v));
}
function loadNestedMap<V>(m: Map<string, Map<string, V>>, e: Entries<Entries<V>> | undefined): void {
  if (!e) return;
  m.clear();
  for (const [k, v] of e) m.set(k, new Map(v));
}

export interface PersistedState {
  guildSettings?: Entries<GuildSettings>;
  economyUsers?: Entries<EconomyUser>;
  warnings?: Entries<Warning[]>;
  voicemasterChannels?: Entries<string>;
  voicemasterBans?: Entries<string[]>;
  userXP?: Entries<UserXP>;
  messageLogs?: Entries<MessageStat[]>;
  voiceSessions?: Entries<VoiceSession[]>;
  activeVoice?: Entries<{ channelId: string; startTime: number }>;
  afkUsers?: Entries<{ reason: string; setAt: number }>;
  customCommands?: Entries<Entries<string>>;
  inventories?: Entries<Entries<number>>;
  starboardStars?: Entries<string[]>;
  starboardPosted?: Entries<string>;
  reactionRolePanels?: Entries<ReactionRolePanel>;
  tickets?: Entries<Ticket>;
  ticketCounter?: Entries<number>;
  boosterRoles?: Entries<string>;
}

export function exportState(): PersistedState {
  return {
    guildSettings: mapEntries(guildSettings),
    economyUsers: mapEntries(economyUsers),
    warnings: mapEntries(warnings),
    voicemasterChannels: mapEntries(voicemasterChannels),
    voicemasterBans: setMapEntries(voicemasterBans),
    userXP: mapEntries(userXP),
    messageLogs: mapEntries(messageLogs),
    voiceSessions: mapEntries(voiceSessions),
    activeVoice: mapEntries(activeVoice),
    afkUsers: mapEntries(afkUsers),
    customCommands: nestedMapEntries(customCommands),
    inventories: nestedMapEntries(inventories),
    starboardStars: setMapEntries(starboardStars),
    starboardPosted: mapEntries(starboardPosted),
    reactionRolePanels: mapEntries(reactionRolePanels),
    tickets: mapEntries(tickets),
    ticketCounter: mapEntries(ticketCounter),
    boosterRoles: mapEntries(boosterRoles),
  };
}

export function importState(s: PersistedState): void {
  loadMap(guildSettings, s.guildSettings);
  loadMap(economyUsers, s.economyUsers);
  loadMap(warnings, s.warnings);
  loadMap(voicemasterChannels, s.voicemasterChannels);
  loadSetMap(voicemasterBans, s.voicemasterBans);
  loadMap(userXP, s.userXP);
  loadMap(messageLogs, s.messageLogs);
  loadMap(voiceSessions, s.voiceSessions);
  loadMap(activeVoice, s.activeVoice);
  loadMap(afkUsers, s.afkUsers);
  loadNestedMap(customCommands, s.customCommands);
  loadNestedMap(inventories, s.inventories);
  loadSetMap(starboardStars, s.starboardStars);
  loadMap(starboardPosted, s.starboardPosted);
  loadMap(reactionRolePanels, s.reactionRolePanels);
  loadMap(tickets, s.tickets);
  loadMap(ticketCounter, s.ticketCounter);
  loadMap(boosterRoles, s.boosterRoles);
}
