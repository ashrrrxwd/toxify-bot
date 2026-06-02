import { Events, Message, PartialMessage, TextChannel, EmbedBuilder } from "discord.js";
import { setSnipe, getGuildSettings } from "../store.js";

export const event = {
  name: Events.MessageDelete,
  once: false,
  async execute(message: Message | PartialMessage): Promise<void> {
    if (!message.author || message.author.bot) return;
    if (!message.content) return;
    if (!message.guildId) return;

    setSnipe(message.channelId, {
      content: message.content,
      authorTag: message.author.tag,
      authorAvatar: message.author.displayAvatarURL(),
      deletedAt: new Date(),
    });

    // Server log
    const settings = getGuildSettings(message.guildId);
    if (!settings.serverLogChannelId) return;
    const logCh = message.guild?.channels.cache.get(settings.serverLogChannelId) as TextChannel | undefined;
    if (!logCh) return;

    const embed = new EmbedBuilder().setColor(0xc0392b)
      .setAuthor({ name: message.author.tag, iconURL: message.author.displayAvatarURL() })
      .setDescription(`**Message deleted** in <#${message.channelId}>`)
      .addFields({ name: "content", value: message.content.slice(0, 1024) })
      .setFooter({ text: `user id: ${message.author.id}` })
      .setTimestamp();
    await logCh.send({ embeds: [embed] }).catch(() => null);
  },
};
