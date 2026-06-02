import {
  Message, EmbedBuilder, AttachmentBuilder,
  ActionRowBuilder, ButtonBuilder, ButtonStyle,
} from "discord.js";
import {
  getMessageStats, getVoiceStats, getUserXP, getMessageRank, getVoiceRank,
  getXpProgress, getMessageDailyHistory, getVoiceDailyHistory, getTopMessageUsers,
} from "../../store.js";
import { generateStatsCard, StatsCardData } from "../../utils/stats-canvas.js";

const C = { main: 0x2b2d31, purple: 0x6c5ce7, blue: 0x3b82f6, green: 0x27ae60 };

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

export function fmtVoice(ms: number): string {
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  if (h === 0 && m === 0) return "0m";
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function miniBar(vals: number[], size = 8): string {
  if (vals.length === 0) return "no data";
  const max = Math.max(...vals, 1);
  const BLOCKS = ["░","▏","▎","▍","▌","▋","▊","▉","█"];
  return vals.map((v) => BLOCKS[Math.round((v / max) * 8)]).join("");
}

function dayLabel(offset: number): string {
  const d = new Date(); d.setDate(d.getDate() - offset);
  return ["Su","Mo","Tu","We","Th","Fr","Sa"][d.getDay()];
}

// ── Reusable button row ───────────────────────────────────────────────────
export function statsRow(userId: string, guildId: string, active: "ov" | "msg" | "vc" | "lb" | "srv"): ActionRowBuilder<ButtonBuilder> {
  const key = `${userId}:${guildId}`;
  const btn = (id: string, label: string, a: typeof active) =>
    new ButtonBuilder()
      .setCustomId(`stats_${id}_${key}`)
      .setLabel(label)
      .setStyle(active === a ? ButtonStyle.Primary : ButtonStyle.Secondary);
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    btn("ov",  "Overview",    "ov"),
    btn("msg", "Messages",    "msg"),
    btn("vc",  "Voice",       "vc"),
    btn("lb",  "Leaderboard", "lb"),
    btn("srv", "Server",      "srv"),
  );
}

// ── Embed builders (used by both commands + button handlers) ──────────────

export function buildMessagesEmbed(
  userId: string, guildId: string, guild: { channels: { cache: Map<string, { name: string }> } } | null,
  target: { username: string; displayAvatarURL(): string },
  msgStats: ReturnType<typeof getMessageStats>,
  msgHistory: number[],
): EmbedBuilder {
  const bars = msgHistory.slice(-7).reverse().map((v, i) => {
    const lbl = dayLabel(i);
    const bar = "▓".repeat(Math.round((v / Math.max(...msgHistory, 1)) * 10));
    return `\`${lbl}\` ${bar || "░"} **${v}**`;
  }).reverse();

  const topCh = msgStats.topChannels.slice(0, 3).map((c) => {
    const name = guild?.channels.cache.get(c.channelId)?.name ?? `#${c.channelId.slice(-4)}`;
    return `#${name}  **${c.count}**`;
  }).join("\n") || "—";

  return new EmbedBuilder().setColor(C.blue)
    .setAuthor({ name: target.username, iconURL: target.displayAvatarURL() })
    .addFields(
      { name: "today",   value: `**${msgStats.day1}** msgs`,   inline: true },
      { name: "7 days",  value: `**${msgStats.day7}** msgs`,   inline: true },
      { name: "14 days", value: `**${msgStats.day14}** msgs`,  inline: true },
      { name: "top channels  (14d)", value: topCh,              inline: false },
      { name: "daily activity  (7d)", value: bars.join("\n") || "—", inline: false },
    )
    .setFooter({ text: "messages" }).setTimestamp();
}

export function buildVoiceEmbed(
  target: { username: string; displayAvatarURL(): string },
  voiceStats: ReturnType<typeof getVoiceStats>,
  voiceHistory: number[],
): EmbedBuilder {
  const bars = voiceHistory.slice(-7).reverse().map((v, i) => {
    const lbl = dayLabel(i);
    const bar = "▓".repeat(Math.round((v / Math.max(...voiceHistory, 1)) * 10));
    return `\`${lbl}\` ${bar || "░"} **${fmtVoice(v)}**`;
  }).reverse();

  return new EmbedBuilder().setColor(C.green)
    .setAuthor({ name: target.username, iconURL: target.displayAvatarURL() })
    .addFields(
      { name: "today",   value: fmtVoice(voiceStats.day1),   inline: true },
      { name: "7 days",  value: fmtVoice(voiceStats.day7),   inline: true },
      { name: "14 days", value: fmtVoice(voiceStats.day14),  inline: true },
      { name: "daily voice  (7d)", value: bars.join("\n") || "—", inline: false },
    )
    .setFooter({ text: "voice" }).setTimestamp();
}

export function buildLBEmbed(
  guildId: string,
  getDisplay: (uid: string) => string,
): EmbedBuilder {
  const top = getTopMessageUsers(guildId, 10);
  const lines = top.map((u, i) =>
    `\`${String(i + 1).padStart(2)}\`  <@${u.userId}>  —  **${u.count.toLocaleString()}** msgs`
  );
  return new EmbedBuilder().setColor(C.purple)
    .setTitle("message leaderboard  (14d)")
    .setDescription(lines.length > 0 ? lines.join("\n") : "no data yet.")
    .setTimestamp();
}

export function buildOverviewEmbed(
  target: { username: string; displayAvatarURL(): string },
  msgStats: ReturnType<typeof getMessageStats>,
  voiceStats: ReturnType<typeof getVoiceStats>,
  xpData: { xp: number },
  level: number, currentXp: number, neededXp: number,
  msgRank: number, voiceRank: number,
): EmbedBuilder {
  const bar = (cur: number, need: number) => {
    const p = Math.round(Math.min(cur / need, 1) * 12);
    return "▓".repeat(p) + "░".repeat(12 - p);
  };
  return new EmbedBuilder().setColor(C.main)
    .setAuthor({ name: target.username, iconURL: target.displayAvatarURL() })
    .addFields(
      { name: "msg rank",   value: msgRank > 0   ? `#${msgRank}`   : "—", inline: true },
      { name: "voice rank", value: voiceRank > 0 ? `#${voiceRank}` : "—", inline: true },
      { name: "level",      value: `${level}`,                             inline: true },
      { name: "messages",   value: `1d **${msgStats.day1}**  7d **${msgStats.day7}**  14d **${msgStats.day14}**`, inline: false },
      { name: "voice",      value: `1d **${fmtVoice(voiceStats.day1)}**  7d **${fmtVoice(voiceStats.day7)}**  14d **${fmtVoice(voiceStats.day14)}**`, inline: false },
      { name: "xp progress", value: `\`${bar(currentXp, neededXp)}\`  ${currentXp.toLocaleString()} / ${neededXp.toLocaleString()}`, inline: false },
    )
    .setFooter({ text: "overview  •  last 14 days" }).setTimestamp();
}

// ── Commands ──────────────────────────────────────────────────────────────

export async function handleUserStats(message: Message, _args: string[]): Promise<void> {
  if (!message.guildId || !message.guild) return;
  const target = message.mentions.users.first() ?? message.author;
  const member = await message.guild.members.fetch(target.id).catch(() => null);
  const thinking = await message.reply("generating stats…").catch(() => null);

  const msgStats = getMessageStats(target.id, message.guildId);
  const voiceStats = getVoiceStats(target.id, message.guildId);
  const xpData = getUserXP(target.id, message.guildId);
  const { level, currentXp, neededXp } = getXpProgress(xpData.xp);
  const msgRank = getMessageRank(target.id, message.guildId);
  const voiceRank = getVoiceRank(target.id, message.guildId);
  const msgHistory = getMessageDailyHistory(target.id, message.guildId);
  const voiceHistory = getVoiceDailyHistory(target.id, message.guildId);

  const row = statsRow(target.id, message.guildId, "ov");

  try {
    const topChannels = msgStats.topChannels.map((c) => ({
      name: message.guild!.channels.cache.get(c.channelId)?.name ?? c.channelId.slice(-4),
      count: c.count,
    }));

    const cardData: StatsCardData = {
      username: target.username,
      discriminator: target.discriminator,
      avatarUrl: target.displayAvatarURL({ extension: "png", size: 128 }),
      createdAt: target.createdAt,
      joinedAt: member?.joinedAt ?? null,
      msgRank, voiceRank,
      msgDay1: msgStats.day1, msgDay7: msgStats.day7, msgDay14: msgStats.day14,
      voiceDay1Ms: voiceStats.day1, voiceDay7Ms: voiceStats.day7, voiceDay14Ms: voiceStats.day14,
      topChannels, xpLevel: level, xpCurrent: currentXp, xpNeeded: neededXp,
      msgHistory, voiceHistory,
    };

    const imageBuffer = await generateStatsCard(cardData);
    const attachment = new AttachmentBuilder(imageBuffer, { name: "stats.png" });
    if (thinking) await thinking.delete().catch(() => null);
    await message.reply({ files: [attachment], components: [row] }).catch(() => null);
  } catch {
    if (thinking) await thinking.delete().catch(() => null);
    const embed = buildOverviewEmbed(target, msgStats, voiceStats, xpData, level, currentXp, neededXp, msgRank, voiceRank);
    await message.reply({ embeds: [embed], components: [row] }).catch(() => null);
  }
}

export async function handleServerStats(message: Message): Promise<void> {
  if (!message.guild || !message.guildId) return;
  const guild = message.guild;
  const owner = await guild.fetchOwner().catch(() => null);
  const channels = guild.channels.cache;
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`stats_srv_0:${message.guildId}`).setLabel("Server").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`stats_lb_0:${message.guildId}`).setLabel("Msg Leaderboard").setStyle(ButtonStyle.Secondary),
  );
  const embed = new EmbedBuilder().setColor(C.main)
    .setAuthor({ name: guild.name, iconURL: guild.iconURL({ size: 256 }) ?? undefined })
    .setThumbnail(guild.iconURL({ size: 256 }) ?? null)
    .addFields(
      { name: "id",          value: guild.id,                                                                          inline: true },
      { name: "owner",       value: owner ? owner.user.tag : "unknown",                                                inline: true },
      { name: "created",     value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:R>`,                              inline: true },
      { name: "members",     value: guild.memberCount.toLocaleString(),                                                 inline: true },
      { name: "channels",    value: `${channels.filter((c) => c.type === 0).size} text  /  ${channels.filter((c) => c.type === 2).size} voice`, inline: true },
      { name: "roles",       value: `${guild.roles.cache.size}`,                                                       inline: true },
      { name: "boosts",      value: `level ${guild.premiumTier}  •  ${guild.premiumSubscriptionCount ?? 0} boosts`,    inline: true },
    ).setTimestamp();
  await message.reply({ embeds: [embed], components: [row] }).catch(() => null);
}
