import { Message, EmbedBuilder, AttachmentBuilder } from "discord.js";
import {
  getMessageStats,
  getVoiceStats,
  getUserXP,
  getMessageRank,
  getVoiceRank,
  getXpProgress,
  getMessageDailyHistory,
  getVoiceDailyHistory,
} from "../../store.js";
import { generateStatsCard, StatsCardData } from "../../utils/stats-canvas.js";

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

export async function handleUserStats(message: Message, _args: string[]): Promise<void> {
  if (!message.guildId || !message.guild) return;
  const target = message.mentions.users.first() ?? message.author;
  const member = await message.guild.members.fetch(target.id).catch(() => null);

  const thinking = await message.reply("📊 Generating stats card…").catch(() => null);

  try {
    const msgStats = getMessageStats(target.id, message.guildId);
    const voiceStats = getVoiceStats(target.id, message.guildId);
    const xpData = getUserXP(target.id, message.guildId);
    const { level, currentXp, neededXp } = getXpProgress(xpData.xp);
    const msgRank = getMessageRank(target.id, message.guildId);
    const voiceRank = getVoiceRank(target.id, message.guildId);
    const msgHistory = getMessageDailyHistory(target.id, message.guildId);
    const voiceHistory = getVoiceDailyHistory(target.id, message.guildId);

    // Resolve channel names for top channels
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
      msgRank,
      voiceRank,
      msgDay1: msgStats.day1,
      msgDay7: msgStats.day7,
      msgDay14: msgStats.day14,
      voiceDay1Ms: voiceStats.day1,
      voiceDay7Ms: voiceStats.day7,
      voiceDay14Ms: voiceStats.day14,
      topChannels,
      xpLevel: level,
      xpCurrent: currentXp,
      xpNeeded: neededXp,
      msgHistory,
      voiceHistory,
    };

    const imageBuffer = await generateStatsCard(cardData);
    const attachment = new AttachmentBuilder(imageBuffer, { name: "stats.png" });

    if (thinking) await thinking.delete().catch(() => null);
    await message.reply({ files: [attachment] }).catch(() => null);
  } catch (err) {
    if (thinking) await thinking.delete().catch(() => null);
    // Fallback to embed if image generation fails
    const msgStats = getMessageStats(target.id, message.guildId);
    const voiceStats = getVoiceStats(target.id, message.guildId);
    const xpData = getUserXP(target.id, message.guildId);
    const { level, currentXp, neededXp } = getXpProgress(xpData.xp);
    const msgRank = getMessageRank(target.id, message.guildId);
    const voiceRank = getVoiceRank(target.id, message.guildId);
    const fmtT = (ms: number) => { const h = Math.floor(ms / 3_600_000); const m = Math.floor((ms % 3_600_000) / 60_000); return h === 0 && m === 0 ? "0h" : h === 0 ? `${m}m` : m === 0 ? `${h}h` : `${h}h ${m}m`; };
    const bar = (cur: number, need: number) => { const p = Math.round(Math.min(cur / need, 1) * 12); return "▓".repeat(p) + "░".repeat(12 - p); };
    const embed = new EmbedBuilder().setColor(0x2f3136)
      .setAuthor({ name: `${target.username}`, iconURL: target.displayAvatarURL() })
      .addFields(
        { name: "🏆 Ranks", value: `💬 #${msgRank > 0 ? msgRank : "N/A"}  🔊 #${voiceRank > 0 ? voiceRank : "N/A"}  ⭐ Lv${level}`, inline: false },
        { name: "💬 Messages", value: `1d: **${msgStats.day1}**  7d: **${msgStats.day7}**  14d: **${msgStats.day14}**`, inline: true },
        { name: "🔊 Voice", value: `1d: **${fmtT(voiceStats.day1)}**  7d: **${fmtT(voiceStats.day7)}**  14d: **${fmtT(voiceStats.day14)}**`, inline: true },
        { name: "⭐ XP", value: `\`${bar(currentXp, neededXp)}\` ${Math.floor((currentXp / neededXp) * 100)}%`, inline: false }
      ).setFooter({ text: "Last 14 days" }).setTimestamp();
    await reply(message, { embeds: [embed] });
  }
}

export async function handleServerStats(message: Message): Promise<void> {
  if (!message.guild) return;
  const guild = message.guild;
  const owner = await guild.fetchOwner().catch(() => null);
  const channels = guild.channels.cache;
  const embed = new EmbedBuilder().setColor(0x2f3136).setTitle(`📊 ${guild.name}`)
    .setThumbnail(guild.iconURL({ size: 256 }) ?? null)
    .addFields(
      { name: "Owner", value: owner ? `${owner.user.tag}` : "Unknown", inline: true },
      { name: "Members", value: `${guild.memberCount.toLocaleString()}`, inline: true },
      { name: "Created", value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:R>`, inline: true },
      { name: "Channels", value: `${channels.filter((c) => c.type === 0).size} text / ${channels.filter((c) => c.type === 2).size} voice`, inline: true },
      { name: "Roles", value: `${guild.roles.cache.size}`, inline: true },
      { name: "Boosts", value: `Level ${guild.premiumTier} (${guild.premiumSubscriptionCount ?? 0})`, inline: true }
    ).setTimestamp();
  await reply(message, { embeds: [embed] });
}
