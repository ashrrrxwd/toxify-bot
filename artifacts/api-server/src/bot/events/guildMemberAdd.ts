import { Events, GuildMember, TextChannel } from "discord.js";
import { getGuildSettings } from "../store.js";
import { logger } from "../../lib/logger.js";

export const event = {
  name: Events.GuildMemberAdd,
  once: false,
  async execute(member: GuildMember) {
    const settings = getGuildSettings(member.guild.id);

    if (settings.autoRoleId) {
      try {
        await member.roles.add(settings.autoRoleId);
      } catch (err) {
        logger.warn({ err, guildId: member.guild.id }, "Failed to assign auto-role");
      }
    }

    if (settings.welcomeChannelId && settings.welcomeMessage) {
      try {
        const channel = member.guild.channels.cache.get(settings.welcomeChannelId) as TextChannel;
        if (channel) {
          const msg = settings.welcomeMessage
            .replace("{user}", `<@${member.id}>`)
            .replace("{server}", member.guild.name)
            .replace("{username}", member.user.username);
          await channel.send(msg);
        }
      } catch (err) {
        logger.warn({ err, guildId: member.guild.id }, "Failed to send welcome message");
      }
    }
  },
};
