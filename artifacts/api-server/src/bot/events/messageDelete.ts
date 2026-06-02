import { Events, Message, PartialMessage } from "discord.js";
import { setSnipe } from "../store.js";

export const event = {
  name: Events.MessageDelete,
  once: false,
  async execute(message: Message | PartialMessage): Promise<void> {
    if (!message.author || message.author.bot) return;
    if (!message.content) return;

    setSnipe(message.channelId, {
      content: message.content,
      authorTag: message.author.tag,
      authorAvatar: message.author.displayAvatarURL(),
      deletedAt: new Date(),
    });
  },
};
