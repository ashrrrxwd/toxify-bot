import { Message, EmbedBuilder } from "discord.js";
import { getMessageStats, getVoiceStats, getUserXP, getMessageRank, getVoiceRank, getXpProgress } from "../../store.js";

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

function fmtTime(ms: number): string {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (h === 0 && m === 0) return "0 hours";
  if (h === 0) return `${m} mins`;
  if (m === 0) return `${h} hours`;
  return `${h}h ${m}m`;
}

function miniBar(val: number, max: number, size = 8): string {
  if (max === 0) return "░".repeat(size);
  const filled = Math.round(Math.min(val / max, 1) * size);
  return "▓".repeat(filled) + "░".repeat(size - filled);
}

export async function handleUserStats(message: Message, args: string[]): Promise<void> {
  if (!message.guildId || !message.guild) return;
  const target = message.mentions.users.first() ?? message.author;
  const member = await message.guild.members.fetch(target.id).catch(() => null);

  const msgStats = getMessageStats(target.id, message.guildId);
  const voiceStats = getVoiceStats(target.id, message.guildId);
  const xpData = getUserXP(target.id, message.guildId);
  const { level, currentXp, neededXp } = getXpProgress(xpData.xp);
  const msgRank = getMessageRank(target.id, message.guildId);
  const voiceRank = getVoiceRank(target.id, message.guildId);

  const topChannels = msgStats.topChannels.slice(0, 3);
  const topChannelText = topChannels.length > 0
    ? topChannels.map((c) => `<#${c.channelId}> — **${c.count}** msgs`).join("\n")
    : "No data";

  const maxMsgs = Math.max(msgStats.day1, msgStats.day7, msgStats.day14, 1);
  const maxVoice = Math.max(voiceStats.day1, voiceStats.day7, voiceStats.day14, 1);

  const embed = new EmbedBuilder()
    .setColor(0x2f3136)
    .setAuthor({ name: `${target.username}  •  ${target.tag}`, iconURL: target.displayAvatarURL() })
    .setThumbnail(target.displayAvatarURL({ size: 256 }))
    .addFields(
      {
        name: "📅 Account Info",
        value: [
          `**Created:** <t:${Math.floor(target.createdTimestamp / 1000)}:D>`,
          member ? `**Joined:** <t:${Math.floor((member.joinedTimestamp ?? 0) / 1000)}:D>` : "",
        ].filter(Boolean).join("\n"),
        inline: true,
      },
      {
        name: "🏆 Server Ranks",
        value: [
          `💬 Message: **${msgStats.day14 > 0 ? `#${msgRank}` : "No data"}**`,
          `🔊 Voice: **${voiceStats.day14 > 0 ? `#${voiceRank}` : "No data"}**`,
          `⭐ Level: **${level}**`,
        ].join("\n"),
        inline: true,
      },
      { name: "\u200b", value: "\u200b", inline: false },
      {
        name: "💬 Messages",
        value: [
          `\`1d \` \`${miniBar(msgStats.day1, maxMsgs)}\` **${msgStats.day1}**`,
          `\`7d \` \`${miniBar(msgStats.day7, maxMsgs)}\` **${msgStats.day7}**`,
          `\`14d\` \`${miniBar(msgStats.day14, maxMsgs)}\` **${msgStats.day14}**`,
        ].join("\n"),
        inline: true,
      },
      {
        name: "🔊 Voice Activity",
        value: [
          `\`1d \` \`${miniBar(voiceStats.day1, maxVoice)}\` **${fmtTime(voiceStats.day1)}**`,
          `\`7d \` \`${miniBar(voiceStats.day7, maxVoice)}\` **${fmtTime(voiceStats.day7)}**`,
          `\`14d\` \`${miniBar(voiceStats.day14, maxVoice)}\` **${fmtTime(voiceStats.day14)}**`,
        ].join("\n"),
        inline: true,
      },
      {
        name: "📊 Top Channels",
        value: topChannelText,
        inline: false,
      },
      {
        name: "⭐ XP & Level",
        value: `Level **${level}** — **${currentXp.toLocaleString()} / ${neededXp.toLocaleString()} XP**\n\`${"▓".repeat(Math.round((currentXp / neededXp) * 12))}${"░".repeat(12 - Math.round((currentXp / neededXp) * 12))}\` ${Math.floor((currentXp / neededXp) * 100)}%`,
        inline: false,
      }
    )
    .setFooter({ text: `Server Lookback: Last 14 days • Timezone: UTC` })
    .setTimestamp();

  await reply(message, { embeds: [embed] });
}

export async function handleServerStats(message: Message): Promise<void> {
  if (!message.guild) return;
  const guild = message.guild;
  const owner = await guild.fetchOwner().catch(() => null);
  const channels = guild.channels.cache;

  const embed = new EmbedBuilder()
    .setColor(0x2f3136)
    .setTitle(`📊 ${guild.name} — Server Stats`)
    .setThumbnail(guild.iconURL({ size: 256 }) ?? null)
    .addFields(
      { name: "Owner", value: owner ? `${owner.user.tag}` : "Unknown", inline: true },
      { name: "Members", value: `${guild.memberCount.toLocaleString()}`, inline: true },
      { name: "Created", value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:R>`, inline: true },
      { name: "Channels", value: `${channels.filter((c) => c.type === 0).size} text / ${channels.filter((c) => c.type === 2).size} voice`, inline: true },
      { name: "Roles", value: `${guild.roles.cache.size}`, inline: true },
      { name: "Boost Level", value: `Level ${guild.premiumTier} (${guild.premiumSubscriptionCount ?? 0} boosts)`, inline: true }
    )
    .setTimestamp();

  await reply(message, { embeds: [embed] });
}
