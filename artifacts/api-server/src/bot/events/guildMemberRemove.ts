import { Events, GuildMember, PartialGuildMember, TextChannel } from "discord.js";
import { getGuildSettings } from "../store.js";
import { logger } from "../../lib/logger.js";

export const event = {
  name: Events.GuildMemberRemove,
  once: false,
  async execute(member: GuildMember | PartialGuildMember) {
    const settings = getGuildSettings(member.guild.id);

    if (settings.goodbyeChannelId && settings.goodbyeMessage) {
      try {
        const channel = member.guild.channels.cache.get(settings.goodbyeChannelId) as TextChannel;
        if (channel) {
          const msg = settings.goodbyeMessage
            .replace("{user}", member.user?.username ?? "Unknown")
            .replace("{server}", member.guild.name)
            .replace("{username}", member.user?.username ?? "Unknown");
          await channel.send(msg);
        }
      } catch (err) {
        logger.warn({ err, guildId: member.guild.id }, "Failed to send goodbye message");
      }
    }
  },
};
