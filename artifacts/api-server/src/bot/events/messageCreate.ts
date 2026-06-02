import { Events, Message, EmbedBuilder, TextChannel } from "discord.js";
import { buildLandingEmbed, helpSelectMenu } from "../commands/prefix/help.js";
import { getGuildSettings, setGuildSettings, addXP, isOnXPCooldown, setXPCooldown, logMessage, getCustomCommand, getLevelUpCaseRewards, addCase, getCaseTypeById } from "../store.js";
import { handleBan, handleKick, handleMute, handleUnmute, handleWarn, handleWarnings, handlePurge, handleUnban, handleSlowmode, handleLock, handleUnlock, handleSoftban, handleTempban, handleNick, handleDehoist, handleNuke, handleHide, handleUnhide, handleImute, handleIunmute, handleVcmute, handleVcunmute, handleVcdeafen, handleVcundeafen, handleVckick, handleStrip, handleRoleall, handleUnroleall, handleBanlist } from "../commands/prefix/mod.js";
import { handleBalance, handleDaily, handleWork, handleDeposit, handleWithdraw, handleRob, handleLeaderboard, handleGive, handleShop, handleBuy, handleInventory, handleBlackjack } from "../commands/prefix/eco.js";
import { handleCoinflip, handleSlots, handle8ball, handleRPS, handlePP, handleIQ, handleGay, handleShip, handleRate, handleMock, handleReverse, handleUWU, handleClap, handleJoke, handleFact, handleWYR, handleTruth, handleDare } from "../commands/prefix/fun.js";
import { handleRank, handleXPLeaderboard } from "../commands/prefix/level.js";
import { handleUserStats, handleServerStats } from "../commands/prefix/stats.js";
import { handleGiveawayStart, handleGiveawayEnd, handleGiveawayReroll, handleGiveawayList } from "../commands/prefix/giveaway.js";
import { handleUserInfo, handleServerInfo, handleAvatar, handlePing, handleSnipe, handleClearSnipe, handleRole, handleSetup, handleEmbed, handleRoleInfo, handleBotInfo, handleColor, handleFirstMessage, handlePoll } from "../commands/prefix/util.js";
import { handleVoicemaster } from "../commands/prefix/voicemaster.js";
import { handleAFK, handleAFKCheck } from "../commands/prefix/afk.js";
import { handleCC } from "../commands/prefix/customcmds.js";
import { handleTicTacToe } from "../commands/prefix/tictactoe.js";
import { handleHunt, handleZoo, handleSell } from "../commands/prefix/hunt.js";
import { handleBattle, handleAccept, handleDeny } from "../commands/prefix/battle.js";
import { handleOpen, handleCases } from "../commands/prefix/cases.js";
import {
  handlePlay, handleSkip, handleStop, handlePause, handleResume,
  handleQueue, handleNowPlaying, handleVolume, handleLoop, handleShuffle, handleLeave,
} from "../commands/prefix/music.js";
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
          const caseRewards = getLevelUpCaseRewards(result.newLevel);
          for (const r of caseRewards) addCase(message.author.id, message.guildId, r.caseId, r.qty);
          const caseLines = caseRewards.map((r) => {
            const ct = getCaseTypeById(r.caseId);
            return ct ? `${ct.emoji} **${ct.name}** ×${r.qty}` : null;
          }).filter(Boolean);
          const embed = new EmbedBuilder()
            .setColor(0x6c5ce7)
            .setAuthor({ name: `level up  —  ${message.author.username}`, iconURL: message.author.displayAvatarURL() })
            .setDescription(
              `${message.author} reached **level ${result.newLevel}** 💬` +
              (caseLines.length ? `\n\n🎁 **rewards:** ${caseLines.join("  ·  ")}\nopen with \`,open <type>\`` : ""),
            )
            .setFooter({ text: "earned from messages" })
            .setTimestamp();
          await dest.send({ embeds: [embed] }).catch(() => null);
        }
      }
    }

    // ── AFK system: auto-remove + notify mentions ──────────────────────────
    await handleAFKCheck(message);

    if (!message.content.startsWith(prefix)) {
      // ── Custom commands ──────────────────────────────────────────────────
      const words = message.content.trim().split(/\s+/);
      const customResponse = getCustomCommand(message.guildId, words[0]);
      if (customResponse) {
        await message.reply(customResponse.replace("{user}", `${message.author}`).replace("{server}", message.guild.name)).catch(() => null);
      }
      return;
    }

    const args = message.content.slice(prefix.length).trim().split(/\s+/);
    const cmd = args.shift()?.toLowerCase();
    if (!cmd) return;

    try {
      switch (cmd) {
        // Moderation
        case "ban": case "b":             await handleBan(message, args); break;
        case "kick": case "k":            await handleKick(message, args); break;
        case "mute": case "timeout":      await handleMute(message, args); break;
        case "unmute": case "untimeout":  await handleUnmute(message, args); break;
        case "warn": case "w":            await handleWarn(message, args); break;
        case "warnings": case "warns":    await handleWarnings(message, args); break;
        case "purge": case "clear": case "prune": await handlePurge(message, args); break;
        case "unban":                     await handleUnban(message, args); break;
        case "slowmode": case "sm":       await handleSlowmode(message, args); break;
        case "lock":                      await handleLock(message, args); break;
        case "unlock":                    await handleUnlock(message, args); break;
        case "softban": case "sb":        await handleSoftban(message, args); break;
        case "tempban": case "tb":        await handleTempban(message, args); break;
        case "nick": case "nickname":     await handleNick(message, args); break;
        case "dehoist":                   await handleDehoist(message); break;
        case "nuke":                      await handleNuke(message); break;
        case "hide":                      await handleHide(message, args); break;
        case "unhide":                    await handleUnhide(message, args); break;
        case "imute":                     await handleImute(message, args); break;
        case "iunmute":                   await handleIunmute(message, args); break;
        case "vcmute":                    await handleVcmute(message); break;
        case "vcunmute":                  await handleVcunmute(message); break;
        case "vcdeafen":                  await handleVcdeafen(message); break;
        case "vcundeafen":                await handleVcundeafen(message); break;
        case "vckick": case "vcdc":       await handleVckick(message); break;
        case "strip":                     await handleStrip(message); break;
        case "roleall":                   await handleRoleall(message, args); break;
        case "unroleall":                 await handleUnroleall(message, args); break;
        case "banlist": case "bans":      await handleBanlist(message); break;

        // Economy
        case "balance": case "bal": case "wallet": await handleBalance(message, args); break;
        case "daily":                     await handleDaily(message); break;
        case "work":                      await handleWork(message); break;
        case "deposit": case "dep":       await handleDeposit(message, args); break;
        case "withdraw": case "with":     await handleWithdraw(message, args); break;
        case "rob":                       await handleRob(message); break;
        case "leaderboard": case "lb": case "top": await handleLeaderboard(message); break;
        case "give": case "pay":          await handleGive(message, args); break;
        case "shop":                      await handleShop(message); break;
        case "buy":                       await handleBuy(message, args); break;
        case "inventory": case "inv": case "items": await handleInventory(message, args); break;
        case "blackjack": case "bj":      await handleBlackjack(message, args); break;

        // Hunt & Animals
        case "hunt": case "h!":           await handleHunt(message); break;
        case "zoo":                        await handleZoo(message); break;
        case "sell":                       await handleSell(message, args); break;

        // Battle
        case "battle": case "fight":       await handleBattle(message, args); break;
        case "accept": case "a":           await handleAccept(message); break;
        case "deny": case "decline":       await handleDeny(message); break;

        // Cases
        case "open":                       await handleOpen(message, args); break;
        case "cases": case "crates":       await handleCases(message); break;

        // Fun
        case "coinflip": case "cf": case "flip": await handleCoinflip(message, args); break;
        case "slots": case "slot":        await handleSlots(message, args); break;
        case "8ball": case "eightball":   await handle8ball(message, args); break;
        case "rps": case "rockpaperscissors": await handleRPS(message, args); break;
        case "pp":                        await handlePP(message, args); break;
        case "iq":                        await handleIQ(message, args); break;
        case "gay":                       await handleGay(message, args); break;
        case "ship":                      await handleShip(message, args); break;
        case "rate":                      await handleRate(message, args); break;
        case "mock":                      await handleMock(message, args); break;
        case "reverse":                   await handleReverse(message, args); break;
        case "uwu":                       await handleUWU(message, args); break;
        case "clap":                      await handleClap(message, args); break;
        case "joke":                      await handleJoke(message); break;
        case "fact":                      await handleFact(message); break;
        case "wyr":                       await handleWYR(message); break;
        case "truth":                     await handleTruth(message); break;
        case "dare":                      await handleDare(message); break;
        case "tictactoe": case "ttt":     await handleTicTacToe(message, args); break;

        // Giveaway
        case "gstart": case "giveaway": {
          const sub = args[0]?.toLowerCase();
          if (cmd === "giveaway") {
            if (sub === "start")  { await handleGiveawayStart(message, args.slice(1)); break; }
            if (sub === "end")    { await handleGiveawayEnd(message, args.slice(1)); break; }
            if (sub === "reroll") { await handleGiveawayReroll(message, args.slice(1)); break; }
            if (sub === "list")   { await handleGiveawayList(message); break; }
            await handleGiveawayStart(message, args); break;
          }
          await handleGiveawayStart(message, args); break;
        }
        case "gend":    await handleGiveawayEnd(message, args); break;
        case "greroll": await handleGiveawayReroll(message, args); break;
        case "glist":   await handleGiveawayList(message); break;

        // Leveling
        case "rank": case "level": case "xp": await handleRank(message, args); break;
        case "xplb": case "ranklist": case "toplevel": await handleXPLeaderboard(message); break;

        // Stats
        case "stats": case "su":  await handleUserStats(message, args); break;
        case "sstats": case "serverstats": await handleServerStats(message); break;

        // Utility
        case "userinfo": case "ui": case "whois": await handleUserInfo(message, args); break;
        case "serverinfo": case "si": case "guild": await handleServerInfo(message); break;
        case "avatar": case "av": case "pfp": await handleAvatar(message, args); break;
        case "ping":              await handlePing(message); break;
        case "snipe": case "s":   await handleSnipe(message); break;
        case "clearsnipe": case "cs": await handleClearSnipe(message); break;
        case "role":              await handleRole(message, args); break;
        case "setup":             await handleSetup(message, args); break;

        // Autorole shorthand
        case "autorole": {
          if (!message.guildId) break;
          if (!message.member?.permissions.has("ManageGuild")) {
            await message.reply("you need **Manage Server** permission.").catch(() => null); break;
          }
          if (args[0]?.toLowerCase() === "disable") {
            setGuildSettings(message.guildId, { autoRoleId: undefined });
            await message.reply({ embeds: [new EmbedBuilder().setColor(0x27ae60).setDescription("autorole disabled.")] }).catch(() => null);
            break;
          }
          const role = message.mentions.roles.first();
          if (!role) {
            await message.reply("usage: `,autorole @role` or `,autorole disable`").catch(() => null); break;
          }
          setGuildSettings(message.guildId, { autoRoleId: role.id });
          await message.reply({ embeds: [new EmbedBuilder().setColor(0x27ae60).setDescription(`autorole set to ${role}  —  new members will automatically receive this role.`)] }).catch(() => null);
          break;
        }
        case "embed":             await handleEmbed(message, args); break;
        case "roleinfo":          await handleRoleInfo(message, args); break;
        case "botinfo": case "bi": await handleBotInfo(message); break;
        case "color": case "colour": await handleColor(message, args); break;
        case "firstmessage": case "fm": await handleFirstMessage(message, args); break;
        case "poll":              await handlePoll(message, args); break;
        case "afk":               await handleAFK(message, args); break;
        case "cc":                await handleCC(message, args); break;

        // Music
        case "play": case "p":                    await handlePlay(message, args); break;
        case "skip": case "sk": case "next":      await handleSkip(message); break;
        case "stop":                              await handleStop(message); break;
        case "pause":                             await handlePause(message); break;
        case "resume": case "unpause":            await handleResume(message); break;
        case "queue": case "q":                   await handleQueue(message); break;
        case "nowplaying": case "np":             await handleNowPlaying(message); break;
        case "volume": case "vol":                await handleVolume(message, args); break;
        case "loop":                              await handleLoop(message, args); break;
        case "shuffle":                           await handleShuffle(message); break;
        case "leave": case "dc": case "disconnect": await handleLeave(message); break;

        // VoiceMaster
        case "voicemaster": case "vm": await handleVoicemaster(message, args); break;

        // Help
        case "help": case "h": case "cmds": case "commands": {
          const botName = message.client.user?.username ?? "bot";
          const avatarURL = message.client.user?.displayAvatarURL() ?? undefined;
          await message.reply({
            embeds: [buildLandingEmbed(botName, prefix, avatarURL)],
            components: [helpSelectMenu()],
          }).catch(() => null);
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
