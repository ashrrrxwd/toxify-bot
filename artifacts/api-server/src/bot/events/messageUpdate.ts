import { Events, Message, PartialMessage, TextChannel, EmbedBuilder } from "discord.js";
import { setEditSnipe, getGuildSettings } from "../store.js";

export const event = {
  name: Events.MessageUpdate,
  once: false,
  async execute(oldMsg: Message | PartialMessage, newMsg: Message | PartialMessage): Promise<void> {
    if (!newMsg.author || newMsg.author.bot) return;
    if (!newMsg.guildId) return;
    const before = oldMsg.content;
    const after = newMsg.content;
    if (!before || !after || before === after) return;

    // Store for ,es (edit snipe)
    setEditSnipe(newMsg.channelId, {
      before,
      after,
      authorTag: newMsg.author.tag,
      authorAvatar: newMsg.author.displayAvatarURL(),
      channelId: newMsg.channelId,
      messageUrl: newMsg.url,
      editedAt: new Date(),
    });

    // Server log
    const settings = getGuildSettings(newMsg.guildId);
    if (!settings.serverLogChannelId) return;
    const logCh = newMsg.guild?.channels.cache.get(settings.serverLogChannelId) as TextChannel | undefined;
    if (!logCh) return;

    const embed = new EmbedBuilder().setColor(0xf0b132)
      .setAuthor({ name: newMsg.author.tag, iconURL: newMsg.author.displayAvatarURL() })
      .setDescription(`**Message edited** in <#${newMsg.channelId}> — [jump](${newMsg.url})`)
      .addFields(
        { name: "before", value: before.slice(0, 1024) || "—" },
        { name: "after",  value: after.slice(0, 1024)  || "—" },
      )
      .setFooter({ text: `user id: ${newMsg.author.id}` })
      .setTimestamp();
    await logCh.send({ embeds: [embed] }).catch(() => null);
  },
};
