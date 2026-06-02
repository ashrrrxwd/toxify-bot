import {
  Events,
  Message,
  EmbedBuilder,
  PermissionFlagsBits,
  TextChannel,
  GuildMember,
} from "discord.js";
import { getGuildSettings, getSnipe } from "../store.js";
import { addWarning, getWarnings } from "../store.js";
import { logger } from "../../lib/logger.js";
import { randomUUID } from "crypto";

function hasPermission(member: GuildMember, flag: bigint): boolean {
  return member.permissions.has(flag);
}

function parseDuration(str: string): number | null {
  const match = str.match(/^(\d+)(s|m|h|d)$/i);
  if (!match) return null;
  const val = parseInt(match[1]);
  const unit = match[2].toLowerCase();
  const mult: Record<string, number> = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return val * mult[unit];
}

export const event = {
  name: Events.MessageCreate,
  once: false,
  async execute(message: Message): Promise<void> {
    if (message.author.bot || !message.guild || !message.guildId) return;

    const settings = getGuildSettings(message.guildId);
    const prefix = settings.prefix ?? ",";

    if (!message.content.startsWith(prefix)) return;

    const args = message.content.slice(prefix.length).trim().split(/\s+/);
    const cmd = args.shift()?.toLowerCase();

    if (!cmd) return;

    const member = message.member;
    if (!member) return;

    try {
      switch (cmd) {
        case "ban":
        case "b": {
          if (!hasPermission(member, PermissionFlagsBits.BanMembers)) {
            await message.reply("You don't have permission to ban members.");
            return;
          }
          const target = message.mentions.users.first();
          if (!target) { await message.reply(`Usage: \`${prefix}ban @user [reason]\``); return; }
          const reason = args.slice(1).join(" ") || "No reason provided";
          const targetMember = await message.guild.members.fetch(target.id).catch(() => null);
          if (targetMember && !targetMember.bannable) { await message.reply("I can't ban that user."); return; }
          await message.guild.members.ban(target.id, { reason: `${message.author.tag}: ${reason}` });
          const embed = new EmbedBuilder()
            .setColor(0xe74c3c)
            .setTitle("User Banned")
            .addFields(
              { name: "User", value: `${target.tag}`, inline: true },
              { name: "Moderator", value: message.author.tag, inline: true },
              { name: "Reason", value: reason }
            )
            .setTimestamp();
          await message.reply({ embeds: [embed] });
          break;
        }

        case "kick":
        case "k": {
          if (!hasPermission(member, PermissionFlagsBits.KickMembers)) {
            await message.reply("You don't have permission to kick members.");
            return;
          }
          const target = message.mentions.users.first();
          if (!target) { await message.reply(`Usage: \`${prefix}kick @user [reason]\``); return; }
          const reason = args.slice(1).join(" ") || "No reason provided";
          const targetMember = await message.guild.members.fetch(target.id).catch(() => null);
          if (!targetMember) { await message.reply("User not found in this server."); return; }
          if (!targetMember.kickable) { await message.reply("I can't kick that user."); return; }
          await targetMember.kick(`${message.author.tag}: ${reason}`);
          const embed = new EmbedBuilder()
            .setColor(0xe67e22)
            .setTitle("User Kicked")
            .addFields(
              { name: "User", value: `${target.tag}`, inline: true },
              { name: "Moderator", value: message.author.tag, inline: true },
              { name: "Reason", value: reason }
            )
            .setTimestamp();
          await message.reply({ embeds: [embed] });
          break;
        }

        case "mute":
        case "m": {
          if (!hasPermission(member, PermissionFlagsBits.ModerateMembers)) {
            await message.reply("You don't have permission to mute members.");
            return;
          }
          const target = message.mentions.users.first();
          const durationStr = args[1];
          if (!target || !durationStr) { await message.reply(`Usage: \`${prefix}mute @user <duration> [reason]\``); return; }
          const ms = parseDuration(durationStr);
          if (!ms || ms > 2419200000) { await message.reply("Invalid duration (e.g. `10m`, `1h`, `7d`, max 28d)."); return; }
          const targetMember = await message.guild.members.fetch(target.id).catch(() => null);
          if (!targetMember) { await message.reply("User not found."); return; }
          const reason = args.slice(2).join(" ") || "No reason provided";
          await targetMember.timeout(ms, `${message.author.tag}: ${reason}`);
          await message.reply(`Muted **${target.tag}** for **${durationStr}**. Reason: ${reason}`);
          break;
        }

        case "warn":
        case "w": {
          if (!hasPermission(member, PermissionFlagsBits.ModerateMembers)) {
            await message.reply("You don't have permission to warn members.");
            return;
          }
          const target = message.mentions.users.first();
          if (!target) { await message.reply(`Usage: \`${prefix}warn @user <reason>\``); return; }
          const reason = args.slice(1).join(" ") || "No reason provided";
          const warning = {
            id: randomUUID(),
            userId: target.id,
            guildId: message.guildId!,
            moderatorId: message.author.id,
            reason,
            createdAt: new Date(),
          };
          addWarning(warning);
          const total = getWarnings(target.id, message.guildId!).length;
          await message.reply(`⚠️ Warned **${target.tag}**. Reason: ${reason} (Total warnings: ${total})`);
          break;
        }

        case "purge":
        case "clear":
        case "prune": {
          if (!hasPermission(member, PermissionFlagsBits.ManageMessages)) {
            await message.reply("You don't have permission to manage messages.");
            return;
          }
          const amount = parseInt(args[0]);
          if (isNaN(amount) || amount < 1 || amount > 100) {
            await message.reply(`Usage: \`${prefix}purge <1-100>\``);
            return;
          }
          await message.delete().catch(() => null);
          const channel = message.channel as TextChannel;
          const deleted = await channel.bulkDelete(amount, true);
          const notice = await channel.send(`Deleted **${deleted.size}** messages.`);
          setTimeout(() => notice.delete().catch(() => null), 3000);
          break;
        }

        case "unban": {
          if (!hasPermission(member, PermissionFlagsBits.BanMembers)) {
            await message.reply("You don't have permission to unban members.");
            return;
          }
          const userId = args[0];
          if (!userId) { await message.reply(`Usage: \`${prefix}unban <userID>\``); return; }
          await message.guild.bans.remove(userId).catch(() => null);
          await message.reply(`Unbanned user \`${userId}\`.`);
          break;
        }

        case "s":
        case "snipe": {
          const snipe = getSnipe(message.channelId);
          if (!snipe) {
            await message.reply("Nothing to snipe — no recently deleted messages.");
            return;
          }
          const embed = new EmbedBuilder()
            .setColor(0x2c2f33)
            .setAuthor({ name: snipe.authorTag, iconURL: snipe.authorAvatar })
            .setDescription(snipe.content)
            .setFooter({ text: `Deleted ${snipe.deletedAt.toLocaleTimeString()}` })
            .setTimestamp(snipe.deletedAt);
          await message.reply({ embeds: [embed] });
          break;
        }

        case "avatar":
        case "av": {
          const target = message.mentions.users.first() ?? message.author;
          const embed = new EmbedBuilder()
            .setColor(0x3498db)
            .setTitle(`${target.username}'s Avatar`)
            .setImage(target.displayAvatarURL({ size: 1024 }));
          await message.reply({ embeds: [embed] });
          break;
        }

        case "userinfo":
        case "ui":
        case "whois": {
          const target = message.mentions.users.first() ?? message.author;
          const targetMember = await message.guild.members.fetch(target.id).catch(() => null);
          const embed = new EmbedBuilder()
            .setColor(0x3498db)
            .setTitle(`${target.tag}`)
            .setThumbnail(target.displayAvatarURL())
            .addFields(
              { name: "ID", value: target.id, inline: true },
              { name: "Joined", value: targetMember ? `<t:${Math.floor((targetMember.joinedTimestamp ?? 0) / 1000)}:R>` : "N/A", inline: true },
              { name: "Created", value: `<t:${Math.floor(target.createdTimestamp / 1000)}:R>`, inline: true }
            );
          await message.reply({ embeds: [embed] });
          break;
        }

        case "ping": {
          const start = Date.now();
          const reply = await message.reply("Pinging...");
          await reply.edit(`🏓 Pong! Latency: **${Date.now() - start}ms**`);
          break;
        }

        case "help":
        case "h": {
          const embed = new EmbedBuilder()
            .setColor(0x5865f2)
            .setTitle(`Text Commands (prefix: \`${prefix}\`)`)
            .addFields(
              {
                name: "Moderation",
                value: [
                  `\`${prefix}ban @user [reason]\` — Ban a user`,
                  `\`${prefix}kick @user [reason]\` — Kick a user`,
                  `\`${prefix}mute @user <duration> [reason]\` — Mute a user`,
                  `\`${prefix}warn @user <reason>\` — Warn a user`,
                  `\`${prefix}purge <amount>\` — Delete messages`,
                  `\`${prefix}unban <userID>\` — Unban a user`,
                ].join("\n"),
              },
              {
                name: "Utility",
                value: [
                  `\`${prefix}s\` / \`${prefix}snipe\` — Snipe a deleted message`,
                  `\`${prefix}av [@user]\` — Show avatar`,
                  `\`${prefix}whois [@user]\` — User info`,
                  `\`${prefix}ping\` — Bot latency`,
                ].join("\n"),
              }
            )
            .setFooter({ text: "Slash commands are also available — type / to see them" });
          await message.reply({ embeds: [embed] });
          break;
        }

        default:
          break;
      }
    } catch (err) {
      logger.error({ err, command: cmd }, "Prefix command error");
      await message.reply("An error occurred running that command.").catch(() => null);
    }
  },
};
