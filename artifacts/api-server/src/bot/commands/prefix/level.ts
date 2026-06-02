import { Message, EmbedBuilder } from "discord.js";
import { getUserXP, getXPLeaderboard, getXpProgress, xpForLevel } from "../../store.js";

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

function progressBar(current: number, needed: number, size = 12): string {
  const pct = Math.min(current / needed, 1);
  const filled = Math.round(pct * size);
  return "▓".repeat(filled) + "░".repeat(size - filled) + ` ${Math.floor(pct * 100)}%`;
}

export async function handleRank(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const target = message.mentions.users.first() ?? message.author;
  const xpData = getUserXP(target.id, message.guildId);
  const { level, currentXp, neededXp } = getXpProgress(xpData.xp);
  const bar = progressBar(currentXp, neededXp);

  const embed = new EmbedBuilder()
    .setColor(0x9b59b6)
    .setTitle(`📊 ${target.username}'s Rank`)
    .setThumbnail(target.displayAvatarURL())
    .addFields(
      { name: "Level", value: `**${level}**`, inline: true },
      { name: "Total XP", value: `**${xpData.xp.toLocaleString()}**`, inline: true },
      { name: "XP to Next Level", value: `**${currentXp.toLocaleString()} / ${neededXp.toLocaleString()}**`, inline: true },
      { name: "Progress", value: `\`${bar}\`` }
    )
    .setTimestamp();
  await reply(message, { embeds: [embed] });
}

export async function handleXPLeaderboard(message: Message): Promise<void> {
  if (!message.guildId) return;
  const top = getXPLeaderboard(message.guildId, 10);
  const medals = ["🥇", "🥈", "🥉"];
  const lines = top.map((u, i) => {
    const { level } = getXpProgress(u.xp);
    return `${medals[i] ?? `**${i + 1}.**`} <@${u.userId}> — Level **${level}** | **${u.xp.toLocaleString()} XP**`;
  });
  const embed = new EmbedBuilder()
    .setColor(0x9b59b6)
    .setTitle("⭐ Level Leaderboard")
    .setDescription(lines.length > 0 ? lines.join("\n") : "No one has earned XP yet.")
    .setTimestamp();
  await reply(message, { embeds: [embed] });
}
