import { Events, GuildMember, PartialGuildMember, TextChannel, EmbedBuilder } from "discord.js";
import { getGuildSettings } from "../store.js";
import { logger } from "../../lib/logger.js";

export const event = {
  name: Events.GuildMemberRemove,
  once: false,
  async execute(member: GuildMember | PartialGuildMember) {
    const settings = getGuildSettings(member.guild.id);

    if (settings.goodbyeChannelId && settings.goodbyeMessage) {
      const channel = member.guild.channels.cache.get(settings.goodbyeChannelId) as TextChannel | undefined;
      if (channel) {
        const msg = settings.goodbyeMessage
          .replace("{user}", member.user?.username ?? "Unknown")
          .replace("{server}", member.guild.name)
          .replace("{username}", member.user?.username ?? "Unknown");
        await channel.send(msg).catch((err) =>
          logger.warn({ err, guildId: member.guild.id }, "Failed to send goodbye message"),
        );
      }
    }

    // Server log
    if (settings.serverLogChannelId && member.user) {
      const logCh = member.guild.channels.cache.get(settings.serverLogChannelId) as TextChannel | undefined;
      if (logCh) {
        const roles = (member as GuildMember).roles?.cache
          .filter((r) => r.id !== member.guild.roles.everyone.id)
          .map((r) => `<@&${r.id}>`)
          .join(" ") || "none";
        const embed = new EmbedBuilder().setColor(0xe74c3c)
          .setAuthor({ name: member.user.tag, iconURL: member.user.displayAvatarURL() })
          .setDescription(`📤 **Member left** — <@${member.id}>`)
          .addFields({ name: "roles", value: roles })
          .setFooter({ text: `id: ${member.id}` }).setTimestamp();
        await logCh.send({ embeds: [embed] }).catch(() => null);
      }
    }
  },
};
