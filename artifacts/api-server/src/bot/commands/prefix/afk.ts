import { Message, EmbedBuilder } from "discord.js";
import { setAFK, getAFK, clearAFK } from "../../store.js";

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

export async function handleAFK(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const reason = args.join(" ") || "AFK";
  setAFK(message.author.id, message.guildId, reason);
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(0x95a5a6)
      .setDescription(`💤 **${message.author.displayName}** is now AFK: *${reason}*`)]
  });
}

export async function handleAFKCheck(message: Message): Promise<void> {
  if (!message.guildId || message.author.bot) return;

  const afk = getAFK(message.author.id, message.guildId);
  if (afk) {
    clearAFK(message.author.id, message.guildId);
    const elapsed = Math.floor((Date.now() - afk.setAt) / 1000);
    const timeStr = elapsed < 60 ? `${elapsed}s` : elapsed < 3600 ? `${Math.floor(elapsed / 60)}m` : `${Math.floor(elapsed / 3600)}h`;
    await message.reply(`👋 Welcome back, ${message.author}! You were AFK for **${timeStr}**.`).catch(() => null);
  }

  const mentioned = message.mentions.users;
  for (const [, user] of mentioned) {
    if (user.id === message.author.id) continue;
    const mentionedAFK = getAFK(user.id, message.guildId);
    if (mentionedAFK) {
      const elapsed = Math.floor((Date.now() - mentionedAFK.setAt) / 1000);
      const timeStr = elapsed < 60 ? `${elapsed}s` : elapsed < 3600 ? `${Math.floor(elapsed / 60)}m` : `${Math.floor(elapsed / 3600)}h`;
      await message.reply({
        embeds: [new EmbedBuilder().setColor(0x95a5a6)
          .setDescription(`💤 **${user.displayName}** is AFK: *${mentionedAFK.reason}* (${timeStr} ago)`)]
      }).catch(() => null);
      break;
    }
  }
}
