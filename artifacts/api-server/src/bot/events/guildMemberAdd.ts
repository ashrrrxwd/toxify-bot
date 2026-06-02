import { Events, GuildMember, TextChannel, EmbedBuilder, PermissionFlagsBits } from "discord.js";
import { getGuildSettings, recordJoin } from "../store.js";
import { logger } from "../../lib/logger.js";

export const event = {
  name: Events.GuildMemberAdd,
  once: false,
  async execute(member: GuildMember) {
    const settings = getGuildSettings(member.guild.id);

    // ── Auto-role ─────────────────────────────────────────────────────────
    if (settings.autoRoleId) {
      try {
        await member.roles.add(settings.autoRoleId);
      } catch (err) {
        logger.warn({ err, guildId: member.guild.id }, "Failed to assign auto-role");
        const logChId = settings.modLogChannelId ?? settings.serverLogChannelId;
        const logCh = logChId ? (member.guild.channels.cache.get(logChId) as TextChannel | undefined) : undefined;
        await logCh?.send({
          embeds: [new EmbedBuilder().setColor(0xc0392b)
            .setTitle("⚠️ Autorole failed")
            .setDescription(`Couldn't give <@&${settings.autoRoleId}> to <@${member.id}>.\n\nMake sure i have **Manage Roles** and that my role is **above** the autorole in **Server Settings → Roles**.`)
            .setTimestamp()],
        }).catch(() => null);
      }
    }

    // ── Welcome message ───────────────────────────────────────────────────
    if (settings.welcomeChannelId && settings.welcomeMessage) {
      const channel = member.guild.channels.cache.get(settings.welcomeChannelId) as TextChannel | undefined;
      if (channel) {
        const msg = settings.welcomeMessage
          .replace("{user}", `<@${member.id}>`)
          .replace("{server}", member.guild.name)
          .replace("{username}", member.user.username);
        await channel.send(msg).catch((err) =>
          logger.warn({ err, guildId: member.guild.id }, "Failed to send welcome message"),
        );
      }
    }

    // ── Server log ────────────────────────────────────────────────────────
    if (settings.serverLogChannelId) {
      const logCh = member.guild.channels.cache.get(settings.serverLogChannelId) as TextChannel | undefined;
      if (logCh) {
        const embed = new EmbedBuilder().setColor(0x27ae60)
          .setAuthor({ name: member.user.tag, iconURL: member.user.displayAvatarURL() })
          .setDescription(`📥 **Member joined** — <@${member.id}>`)
          .addFields(
            { name: "account created", value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`, inline: true },
            { name: "member count", value: member.guild.memberCount.toLocaleString(), inline: true },
          )
          .setFooter({ text: `id: ${member.id}` }).setTimestamp();
        await logCh.send({ embeds: [embed] }).catch(() => null);
      }
    }

    // ── Anti-raid ─────────────────────────────────────────────────────────
    const antiRaid = settings.antiRaid;
    if (!antiRaid?.enabled) return;

    const recentJoins = recordJoin(member.guild.id);
    const windowJoins = recentJoins.filter((t) => Date.now() - t < antiRaid.windowMs);

    if (windowJoins.length >= antiRaid.threshold) {
      logger.warn({ guildId: member.guild.id, joins: windowJoins.length }, "Anti-raid triggered");

      if (antiRaid.action === "kick") {
        await member.kick("Anti-raid protection").catch(() => null);
      } else if (antiRaid.action === "ban") {
        await member.ban({ reason: "Anti-raid protection" }).catch(() => null);
      } else if (antiRaid.action === "lockdown") {
        // Lock all text channels
        const everyone = member.guild.roles.everyone;
        const textChannels = member.guild.channels.cache.filter((c) => c.type === 0);
        for (const [, ch] of textChannels) {
          await (ch as TextChannel).permissionOverwrites.edit(everyone, { SendMessages: false }).catch(() => null);
        }
        if (settings.serverLogChannelId) {
          const logCh = member.guild.channels.cache.get(settings.serverLogChannelId) as TextChannel | undefined;
          await logCh?.send({
            embeds: [new EmbedBuilder().setColor(0xc0392b)
              .setTitle("🚨 Anti-Raid Lockdown")
              .setDescription(`**${windowJoins.length}** members joined in ${antiRaid.windowMs / 1000}s — server locked.\nUnlock with \`,antiraid off\` then use \`,unlock\` in each channel.`)
              .setTimestamp()],
          }).catch(() => null);
        }
      }
    }
  },
};
