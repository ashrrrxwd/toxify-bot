import { Events, Message, EmbedBuilder, TextChannel, PermissionFlagsBits } from "discord.js";
import { buildLandingEmbed, helpSelectMenu, buildCategoryEmbed } from "../commands/prefix/help.js";
import { getGuildSettings, setGuildSettings, addXP, isOnXPCooldown, setXPCooldown, logMessage, getCustomCommand, getLevelUpCaseRewards, addCase, getCaseTypeById, trackSpam } from "../store.js";
import { handleBan, handleKick, handleMute, handleUnmute, handleWarn, handleWarnings, handlePurge, handleUnban, handleSlowmode, handleLock, handleUnlock, handleSoftban, handleTempban, handleNick, handleDehoist, handleNuke, handleHide, handleUnhide, handleImute, handleIunmute, handleVcmute, handleVcunmute, handleVcdeafen, handleVcundeafen, handleVckick, handleStrip, handleRoleall, handleUnroleall, handleBanlist, handleLockdown, handleUnlockdown } from "../commands/prefix/mod.js";
import { handleBalance, handleDaily, handleWork, handleDeposit, handleWithdraw, handleRob, handleLeaderboard, handleGive, handleShop, handleBuy, handleInventory, handleBlackjack } from "../commands/prefix/eco.js";
import { handleCoinflip, handleSlots, handle8ball, handleRPS, handlePP, handleIQ, handleIP, handleGay, handleShip, handleRate, handleMock, handleReverse, handleUWU, handleClap, handleJoke, handleFact, handleWYR, handleTruth, handleDare } from "../commands/prefix/fun.js";
import { handleRank, handleXPLeaderboard } from "../commands/prefix/level.js";
import { handleUserStats, handleServerStats } from "../commands/prefix/stats.js";
import { handleGiveawayStart, handleGiveawayEnd, handleGiveawayReroll, handleGiveawayList } from "../commands/prefix/giveaway.js";
import { handleUserInfo, handleServerInfo, handleAvatar, handlePing, handleSnipe, handleClearSnipe, handleRole, handleQuickRole, handleSetup, handleEmbed, handleRoleInfo, handleBotInfo, handleColor, handleFirstMessage, handlePoll } from "../commands/prefix/util.js";
import { handleVoicemaster } from "../commands/prefix/voicemaster.js";
import { handleBoosterRole } from "../commands/prefix/booster.js";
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
import { handleAutomod } from "../commands/prefix/automod.js";
import { handleTicket } from "../commands/prefix/ticket.js";
import { handleReactRole } from "../commands/prefix/reactroles.js";
import { handleEditSnipe, handleClearEditSnipe, handleSteal, handleCalc, handleRolecolor, handleRemind, handleReminders, handleDelReminder } from "../commands/prefix/util.js";
import { handleUrban } from "../commands/prefix/fun.js";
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
              `${message.author} reached **level ${result.newLevel}**` +
              (caseLines.length ? `\n\n**rewards:** ${caseLines.join("  ·  ")}\nopen with \`,open <type>\`` : ""),
            )
            .setFooter({ text: "earned from messages" })
            .setTimestamp();
          await dest.send({ embeds: [embed] }).catch(() => null);
        }
      }
    }

    // ── AFK system: auto-remove + notify mentions ──────────────────────────
    await handleAFKCheck(message);

    // ── Automod ────────────────────────────────────────────────────────────
    const am = settings.automod;
    if (am && !message.member?.permissions.has(PermissionFlagsBits.ManageMessages)) {
      const isIgnoredCh = am.ignoredChannels.includes(message.channelId);
      const isIgnoredRole = message.member?.roles.cache.some((r) => am.ignoredRoles.includes(r.id)) ?? false;
      if (!isIgnoredCh && !isIgnoredRole) {
        const content = message.content.toLowerCase();
        let violated = false;

        const ch = message.channel as TextChannel;
        const autoDelete = (m: { delete: () => Promise<any> }) => setTimeout(() => m.delete().catch(() => null), 3000);

        // Anti-spam
        if (am.antiSpam) {
          const count = trackSpam(message.guildId, message.author.id);
          if (count >= am.spamThreshold) {
            await message.delete().catch(() => null);
            await ch.send({ content: `${message.author} please slow down.` }).then(autoDelete).catch(() => null);
            violated = true;
          }
        }

        if (!violated && am.antiInvite && /discord\.gg\/|discord\.com\/invite\//.test(content)) {
          await message.delete().catch(() => null);
          await ch.send({ content: `${message.author} server invites are not allowed here.` }).then(autoDelete).catch(() => null);
          violated = true;
        }

        if (!violated && am.antiLinks && /https?:\/\//.test(content)) {
          await message.delete().catch(() => null);
          await ch.send({ content: `${message.author} links are not allowed here.` }).then(autoDelete).catch(() => null);
          violated = true;
        }

        if (!violated && am.badWords.length > 0 && am.badWords.some((w) => content.includes(w))) {
          await message.delete().catch(() => null);
          await ch.send({ content: `${message.author} watch your language.` }).then(autoDelete).catch(() => null);
        }
      }
    }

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
        case "lockdown":                  await handleLockdown(message, args); break;
        case "unlockdown":                await handleUnlockdown(message, args); break;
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
        case "ip":                        await handleIP(message, args); break;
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
        case "r":                 await handleQuickRole(message, args); break;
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
          let role = message.mentions.roles.first() ?? null;
          if (!role && args[0] && message.guild) {
            const q = args.join(" ").toLowerCase().trim();
            const byId = /^\d{17,20}$/.test(q) ? message.guild.roles.cache.get(q) : null;
            if (byId) {
              role = byId;
            } else {
              const matches = message.guild.roles.cache.filter((r) => r.id !== message.guild!.id && r.name.toLowerCase().includes(q));
              const exact = matches.find((r) => r.name.toLowerCase() === q);
              if (matches.size > 1 && !exact) {
                const list = matches.first(5).map((r) => `\`${r.name}\``).join(", ");
                await message.reply(`multiple roles match **${args.join(" ")}**: ${list}${matches.size > 5 ? ", …" : ""}. be more specific or @mention the role.`).catch(() => null); break;
              }
              role = exact ?? matches.first() ?? null;
            }
          }
          if (!role) {
            await message.reply("usage: `,autorole @role` (or role name / id), or `,autorole disable`").catch(() => null); break;
          }
          const me = message.guild?.members.me;
          if (!me?.permissions.has("ManageRoles")) {
            await message.reply({ embeds: [new EmbedBuilder().setColor(0xc0392b).setDescription("i don't have the **Manage Roles** permission, so i can't assign roles. give me that permission first.")] }).catch(() => null); break;
          }
          if (role.managed) {
            await message.reply({ embeds: [new EmbedBuilder().setColor(0xc0392b).setDescription(`**${role.name}** is managed by an integration/bot and can't be assigned manually.`)] }).catch(() => null); break;
          }
          if (me.roles.highest.comparePositionTo(role) <= 0) {
            await message.reply({ embeds: [new EmbedBuilder().setColor(0xc0392b).setDescription(`**${role.name}** is **higher than (or equal to) my highest role**, so Discord won't let me assign it.\n\nMove my role above **${role.name}** in **Server Settings → Roles**, then try again.`)] }).catch(() => null); break;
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

        // New utility commands
        case "es": case "editsnipe": await handleEditSnipe(message); break;
        case "ces": case "clearesnipe": case "cleareditnipe": await handleClearEditSnipe(message); break;
        case "steal":             await handleSteal(message, args); break;
        case "calc": case "calculate": await handleCalc(message, args); break;
        case "rolecolor": case "rc": await handleRolecolor(message, args); break;
        case "remind":            await handleRemind(message, args); break;
        case "reminders":         await handleReminders(message); break;
        case "delreminder": case "rmreminder": await handleDelReminder(message, args); break;

        // Fun
        case "urban": case "ud":  await handleUrban(message, args); break;

        // Automod
        case "automod": case "am": await handleAutomod(message, args); break;

        // Ticket
        case "ticket":            await handleTicket(message, args); break;

        // Reaction Roles
        case "reactrole": case "rr": await handleReactRole(message, args); break;

        // Setup extensions
        case "serverlog": case "setlog": {
          if (!message.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
            await message.reply("you need **Manage Server** permission.").catch(() => null); break;
          }
          const ch = message.mentions.channels.first() ?? null;
          const off = args[0]?.toLowerCase() === "off";
          setGuildSettings(message.guildId!, { serverLogChannelId: off ? undefined : (ch?.id ?? undefined) });
          await message.reply(off ? "server logging disabled." : ch ? `server log channel set to ${ch}.` : "mention a channel or use `off`.").catch(() => null);
          break;
        }
        case "starboard": {
          if (!message.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
            await message.reply("you need **Manage Server** permission.").catch(() => null); break;
          }
          const sub2 = args[0]?.toLowerCase();
          if (sub2 === "off") {
            setGuildSettings(message.guildId!, { starboardChannelId: undefined });
            await message.reply("starboard disabled.").catch(() => null); break;
          }
          const ch2 = message.mentions.channels.first();
          const threshold2 = parseInt(args.find((a) => /^\d+$/.test(a)) ?? "3") || 3;
          if (!ch2) { await message.reply("usage: `,starboard #channel [threshold]`  or `,starboard off`").catch(() => null); break; }
          setGuildSettings(message.guildId!, { starboardChannelId: ch2.id, starboardThreshold: threshold2 });
          await message.reply(`starboard set to ${ch2} — threshold: **${threshold2}**`).catch(() => null); break;
        }
        case "antiraid": {
          if (!message.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
            await message.reply("you need **Manage Server** permission.").catch(() => null); break;
          }
          const sub3 = args[0]?.toLowerCase();
          if (sub3 === "off" || sub3 === "disable") {
            setGuildSettings(message.guildId!, { antiRaid: undefined });
            await message.reply("anti-raid disabled.").catch(() => null); break;
          }
          if (sub3 === "on" || sub3 === "enable") {
            const threshold3 = parseInt(args[1]) || 10;
            const windowSec = parseInt(args[2]) || 10;
            const action3 = (["kick","ban","lockdown"].includes(args[3]?.toLowerCase()) ? args[3].toLowerCase() : "kick") as "kick"|"ban"|"lockdown";
            setGuildSettings(message.guildId!, { antiRaid: { enabled: true, threshold: threshold3, windowMs: windowSec * 1000, action: action3 } });
            await message.reply(`anti-raid **enabled** — **${threshold3}** joins in **${windowSec}s** triggers **${action3}**.`).catch(() => null); break;
          }
          await message.reply("usage: `,antiraid on <threshold> <windowSecs> <kick|ban|lockdown>`  or `,antiraid off`").catch(() => null);
          break;
        }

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

        // Booster custom role
        case "br": case "boosterrole": await handleBoosterRole(message, args); break;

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
        case "modhelp": case "mhelp": case "modcommands": {
          const botName = message.client.user?.username ?? "bot";
          const avatarURL = message.client.user?.displayAvatarURL() ?? undefined;
          await message.reply({
            embeds: [buildCategoryEmbed("moderation", prefix, botName, avatarURL)],
          }).catch(() => null);
          break;
        }

        default: break;
      }
    } catch (err) {
      logger.error({ err, cmd }, "Prefix command error");
      await message.reply("An error occurred running that command.").catch(() => null);
    }
  },
};
