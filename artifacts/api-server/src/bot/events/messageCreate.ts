import { Events, Message, EmbedBuilder, TextChannel } from "discord.js";
import { getGuildSettings, addXP, isOnXPCooldown, setXPCooldown, logMessage } from "../store.js";
import { handleBan, handleKick, handleMute, handleUnmute, handleWarn, handleWarnings, handlePurge, handleUnban, handleSlowmode, handleLock, handleUnlock } from "../commands/prefix/mod.js";
import { handleBalance, handleDaily, handleWork, handleDeposit, handleWithdraw, handleRob, handleLeaderboard, handleGive } from "../commands/prefix/eco.js";
import { handleCoinflip, handleSlots, handle8ball, handleRPS } from "../commands/prefix/fun.js";
import { handleRank, handleXPLeaderboard } from "../commands/prefix/level.js";
import { handleUserStats, handleServerStats } from "../commands/prefix/stats.js";
import { handleGiveawayStart, handleGiveawayEnd, handleGiveawayReroll, handleGiveawayList } from "../commands/prefix/giveaway.js";
import { handleUserInfo, handleServerInfo, handleAvatar, handlePing, handleSnipe, handleRole, handleSetup, handleEmbed } from "../commands/prefix/util.js";
import { handleVoicemaster } from "../commands/prefix/voicemaster.js";
import { logger } from "../../lib/logger.js";

export const event = {
  name: Events.MessageCreate,
  once: false,
  async execute(message: Message): Promise<void> {
    if (message.author.bot || !message.guild || !message.guildId) return;

    const settings = getGuildSettings(message.guildId);
    const prefix = settings.prefix ?? ",";

    // ── XP & Message Tracking (every message) ─────────────────────────────
    logMessage(message.author.id, message.guildId, message.channelId);

    if (!isOnXPCooldown(message.author.id, message.guildId)) {
      const xpGain = Math.floor(Math.random() * 11) + 15; // 15–25 XP
      const result = addXP(message.author.id, message.guildId, xpGain);
      setXPCooldown(message.author.id, message.guildId);

      if (result.leveledUp) {
        const levelUpChannelId = settings.levelUpChannelId;
        const dest = levelUpChannelId
          ? (message.guild.channels.cache.get(levelUpChannelId) as TextChannel | undefined)
          : (message.channel as TextChannel);

        if (dest) {
          const embed = new EmbedBuilder()
            .setColor(0x9b59b6)
            .setTitle("⭐ Level Up!")
            .setDescription(`${message.author} reached **Level ${result.newLevel}**! 🎉`)
            .setThumbnail(message.author.displayAvatarURL())
            .setTimestamp();
          await dest.send({ embeds: [embed] }).catch(() => null);
        }
      }
    }

    // ── Prefix Command Routing ─────────────────────────────────────────────
    if (!message.content.startsWith(prefix)) return;

    const args = message.content.slice(prefix.length).trim().split(/\s+/);
    const cmd = args.shift()?.toLowerCase();
    if (!cmd) return;

    try {
      switch (cmd) {
        // Moderation
        case "ban": case "b":         await handleBan(message, args); break;
        case "kick": case "k":        await handleKick(message, args); break;
        case "mute": case "timeout":  await handleMute(message, args); break;
        case "unmute": case "untimeout": await handleUnmute(message, args); break;
        case "warn": case "w":        await handleWarn(message, args); break;
        case "warnings": case "warns": await handleWarnings(message, args); break;
        case "purge": case "clear": case "prune": await handlePurge(message, args); break;
        case "unban":                 await handleUnban(message, args); break;
        case "slowmode": case "sm":   await handleSlowmode(message, args); break;
        case "lock":                  await handleLock(message, args); break;
        case "unlock":                await handleUnlock(message, args); break;

        // Economy
        case "balance": case "bal": case "wallet": await handleBalance(message, args); break;
        case "daily":                 await handleDaily(message); break;
        case "work":                  await handleWork(message); break;
        case "deposit": case "dep":   await handleDeposit(message, args); break;
        case "withdraw": case "with": await handleWithdraw(message, args); break;
        case "rob":                   await handleRob(message); break;
        case "leaderboard": case "lb": case "top": await handleLeaderboard(message); break;
        case "give": case "pay":      await handleGive(message, args); break;

        // Fun
        case "coinflip": case "cf": case "flip": await handleCoinflip(message, args); break;
        case "slots": case "slot":    await handleSlots(message, args); break;
        case "8ball": case "eightball": await handle8ball(message, args); break;
        case "rps": case "rockpaperscissors": await handleRPS(message, args); break;

        // Giveaway
        case "gstart": case "giveaway": {
          const sub = args[0]?.toLowerCase();
          if (cmd === "giveaway") {
            if (sub === "start")   { await handleGiveawayStart(message, args.slice(1)); break; }
            if (sub === "end")     { await handleGiveawayEnd(message, args.slice(1)); break; }
            if (sub === "reroll")  { await handleGiveawayReroll(message, args.slice(1)); break; }
            if (sub === "list")    { await handleGiveawayList(message); break; }
            await handleGiveawayStart(message, args); break;
          }
          await handleGiveawayStart(message, args); break;
        }
        case "gend":     await handleGiveawayEnd(message, args); break;
        case "greroll":  await handleGiveawayReroll(message, args); break;
        case "glist":    await handleGiveawayList(message); break;

        // Leveling
        case "rank": case "level": case "xp": await handleRank(message, args); break;
        case "xplb": case "ranklist": case "toplevel": await handleXPLeaderboard(message); break;

        // Stats
        case "stats": case "su": await handleUserStats(message, args); break;
        case "sstats": case "serverstats": await handleServerStats(message); break;

        // Utility
        case "userinfo": case "ui": case "whois": await handleUserInfo(message, args); break;
        case "serverinfo": case "si": case "guild": await handleServerInfo(message); break;
        case "avatar": case "av": case "pfp": await handleAvatar(message, args); break;
        case "ping":   await handlePing(message); break;
        case "snipe": case "s": await handleSnipe(message); break;
        case "role":   await handleRole(message, args); break;
        case "setup":  await handleSetup(message, args); break;
        case "embed":  await handleEmbed(message, args); break;
        case "voicemaster": case "vm": await handleVoicemaster(message, args); break;

        // Help
        case "help": case "h": case "cmds": case "commands": {
          const p = prefix;
          const embed = new EmbedBuilder()
            .setColor(0x5865f2)
            .setTitle("📋 All Commands")
            .setDescription(`Prefix: \`${p}\` — use \`${p}help\` anytime.`)
            .addFields(
              { name: "🛡️ Moderation", value: `\`${p}ban\` \`${p}kick\` \`${p}mute\` \`${p}unmute\` \`${p}warn\` \`${p}warnings\` \`${p}purge\` \`${p}unban\` \`${p}slowmode\` \`${p}lock\` \`${p}unlock\`` },
              { name: "💰 Economy", value: `\`${p}balance\` \`${p}daily\` \`${p}work\` \`${p}deposit\` \`${p}withdraw\` \`${p}rob\` \`${p}leaderboard\` \`${p}give\`` },
              { name: "🎮 Fun", value: `\`${p}coinflip\` \`${p}slots\` \`${p}8ball\` \`${p}rps\`` },
              { name: "🎉 Giveaway", value: `\`${p}gstart <dur> <winners> <prize>\` \`${p}gend <id>\` \`${p}greroll <id>\` \`${p}glist\`` },
              { name: "⭐ Leveling", value: `\`${p}rank [@user]\` — level & XP progress\n\`${p}xplb\` — XP leaderboard` },
              { name: "📊 Stats", value: `\`${p}stats [@user]\` / \`${p}su [@user]\` — image stats card\n\`${p}sstats\` — server overview` },
              { name: "🔧 Utility", value: `\`${p}userinfo [@user]\` \`${p}serverinfo\` \`${p}avatar [@user]\`\n\`${p}ping\` \`${p}snipe\` \`${p}embed <text>\` \`${p}role add/remove @u @r\`` },
              {
                name: "🎤 VoiceMaster  *(Manage Server)*",
                value: `\`${p}voicemaster setup\` — auto-creates a category, join-to-create voice channel, and a control panel with buttons (lock, hide, rename, limit, kick)`,
              },
              {
                name: "⚙️ Setup  *(Manage Server)*",
                value: [
                  `\`${p}setup welcome #ch [msg]\` — welcome message`,
                  `\`${p}setup goodbye #ch [msg]\` — goodbye message`,
                  `\`${p}setup autorole @role\` — auto-assign role on join`,
                  `\`${p}setup modlog #ch\` — mod log channel`,
                  `\`${p}setup vanity <code> @role\` — vanity status role`,
                  `\`${p}setup levelup #ch\` — level-up announcements`,
                  `\`${p}setup prefix <char>\` — change prefix`,
                  `\`${p}setup view\` — show current config`,
                ].join("\n"),
              }
            )
            .setFooter({ text: "Use /commands for this same list as a slash command" })
            .setTimestamp();
          await message.reply({ embeds: [embed] }).catch(() => null);
          break;
        }

        default: break;
      }
    } catch (err) {
      logger.error({ err, cmd }, "Prefix command error");
      await message.reply("❌ An error occurred running that command.").catch(() => null);
    }
  },
};
