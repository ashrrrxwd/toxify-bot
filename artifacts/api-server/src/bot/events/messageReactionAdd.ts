import { Events, MessageReaction, User, PartialMessageReaction, PartialUser, TextChannel, EmbedBuilder } from "discord.js";
import { getGuildSettings, addStar, getStarboardPosted, setStarboardPosted } from "../store.js";

export const event = {
  name: Events.MessageReactionAdd,
  once: false,
  async execute(reaction: MessageReaction | PartialMessageReaction, user: User | PartialUser): Promise<void> {
    if (user.bot) return;
    if (reaction.partial) { try { await reaction.fetch(); } catch { return; } }
    if (reaction.message.partial) { try { await reaction.message.fetch(); } catch { return; } }

    const msg = reaction.message;
    if (!msg.guild || !msg.guildId) return;
    const settings = getGuildSettings(msg.guildId);

    // Starboard
    if (reaction.emoji.name === "⭐" && settings.starboardChannelId) {
      const threshold = settings.starboardThreshold ?? 3;
      const count = addStar(msg.guildId, msg.id, user.id!);

      const starCh = msg.guild.channels.cache.get(settings.starboardChannelId) as TextChannel | undefined;
      if (!starCh) return;

      // Don't star messages in the starboard channel itself
      if (msg.channelId === settings.starboardChannelId) return;
      // Don't self-star
      if (msg.author?.id === user.id) return;

      const existingId = getStarboardPosted(msg.guildId, msg.id);

      if (count >= threshold) {
        const starLabel = `⭐ **${count}** <#${msg.channelId}>`;
        const embed = new EmbedBuilder().setColor(0xf0b132)
          .setAuthor({ name: msg.author?.tag ?? "Unknown", iconURL: msg.author?.displayAvatarURL() })
          .setDescription(msg.content?.slice(0, 2048) || null)
          .setTimestamp(msg.createdAt)
          .setFooter({ text: `message id: ${msg.id}` });

        // Attach first image if any
        const img = msg.attachments.find((a) => a.contentType?.startsWith("image/"));
        if (img) embed.setImage(img.url);

        if (existingId) {
          // Update the existing starboard post
          const existing = await starCh.messages.fetch(existingId).catch(() => null);
          if (existing) await existing.edit({ content: starLabel, embeds: [embed] }).catch(() => null);
        } else {
          const posted = await starCh.send({ content: starLabel, embeds: [embed] }).catch(() => null);
          if (posted) setStarboardPosted(msg.guildId, msg.id, posted.id);
        }
      }
    }
  },
};
