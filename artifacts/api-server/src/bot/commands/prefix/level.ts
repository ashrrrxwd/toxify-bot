import { Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";
import { getUserXP, getXPLeaderboard, getXpProgress } from "../../store.js";

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

const C = { main: 0x2b2d31, purple: 0x6c5ce7 };

function progressBar(current: number, needed: number, size = 14): string {
  const pct = Math.min(current / needed, 1);
  const filled = Math.round(pct * size);
  return "▓".repeat(filled) + "░".repeat(size - filled) + `  ${Math.floor(pct * 100)}%`;
}

export async function handleRank(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const target = message.mentions.users.first() ?? message.author;
  const xpData = getUserXP(target.id, message.guildId);
  const { level, currentXp, neededXp } = getXpProgress(xpData.xp);

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`xp_lb_${message.guildId}`)
      .setLabel("XP Leaderboard")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`xp_st_${target.id}:${message.guildId}`)
      .setLabel("View Stats")
      .setStyle(ButtonStyle.Secondary),
  );

  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.purple)
      .setAuthor({ name: target.username, iconURL: target.displayAvatarURL() })
      .addFields(
        { name: "level",    value: `**${level}**`,                                                              inline: true },
        { name: "xp",       value: `**${xpData.xp.toLocaleString()}**`,                                        inline: true },
        { name: "next",     value: `**${currentXp.toLocaleString()} / ${neededXp.toLocaleString()}**`,          inline: true },
        { name: "progress", value: `\`${progressBar(currentXp, neededXp)}\`` }
      ).setTimestamp()],
    components: [row],
  });
}

export async function handleXPLeaderboard(message: Message): Promise<void> {
  if (!message.guildId) return;
  const top = getXPLeaderboard(message.guildId, 10);
  const lines = top.map((u, i) => {
    const { level } = getXpProgress(u.xp);
    return `\`${String(i + 1).padStart(2)}\`  <@${u.userId}>  —  level **${level}**  •  **${u.xp.toLocaleString()} xp**`;
  });
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.purple)
      .setTitle("xp leaderboard")
      .setDescription(lines.length > 0 ? lines.join("\n") : "no xp earned yet.")
      .setTimestamp()]
  });
}
