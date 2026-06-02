import {
  Events, Interaction, ModalBuilder, TextInputBuilder, TextInputStyle,
  ActionRowBuilder, StringSelectMenuBuilder, ButtonInteraction, VoiceChannel,
  EmbedBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder, StringSelectMenuInteraction,
} from "discord.js";
import { buildCategoryEmbed, helpSelectMenu, type Category } from "../commands/prefix/help.js";
import { getQueue, deleteQueue } from "../music/queue.js";
import { playNext } from "../music/player.js";
import { execute as executeCommands } from "../commands/slash/commands.js";
import {
  getVoicemasterOwner, isVoicemasterChannel, addVoicemasterChannel,
  addVcBan, removeVcBan, getVcBans, clearVcBans,
  getBJGame, deleteBJGame, setEconomyUser, getEconomyUser,
  getTopUsers, getMessageStats, getVoiceStats, getUserXP, getXpProgress,
  getMessageRank, getVoiceRank, getMessageDailyHistory, getVoiceDailyHistory,
  getGuildSettings, updateTicket,
} from "../store.js";
import { handleTTTButton } from "../commands/prefix/tictactoe.js";
import {
  openTicket, closeTicket, ticketOpenModal, topicSelectRow, handleTranscriptButton,
} from "../commands/prefix/ticket.js";
import { handleReactRoleButton } from "../commands/prefix/reactroles.js";
import {
  statsRow, buildMessagesEmbed, buildVoiceEmbed, buildLBEmbed, buildOverviewEmbed, fmtVoice,
} from "../commands/prefix/stats.js";
import { buildBalanceEmbed, balanceRow } from "../commands/prefix/eco.js";
import { generateStatsCard, StatsCardData } from "../utils/stats-canvas.js";
import { endGiveaway } from "../commands/utility/giveaway.js";
import { findGiveawayByMessageId, getXPLeaderboard } from "../store.js";
import { getClient } from "../client.js";
import { logger } from "../../lib/logger.js";

// ── Blackjack helpers ─────────────────────────────────────────────────────

function cardValue(card: string): number {
  const rank = card.replace(/[♠♥♦♣]/g, "").trim();
  if (["J","Q","K"].includes(rank)) return 10;
  if (rank === "A") return 11;
  return parseInt(rank);
}

function handTotal(hand: string[]): number {
  let total = hand.reduce((s, c) => s + cardValue(c), 0);
  let aces = hand.filter(c => c.startsWith("A")).length;
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return total;
}

function bjEmbed(playerHand: string[], dealerHand: string[], bet: number, status: string, color: number, showDealer = false): EmbedBuilder {
  return new EmbedBuilder().setColor(color)
    .setTitle("blackjack")
    .addFields(
      { name: `your hand  (${handTotal(playerHand)})`,    value: `\`${playerHand.join("  ")}\``,                                        inline: false },
      { name: `dealer's hand${showDealer ? `  (${handTotal(dealerHand)})` : ""}`, value: showDealer ? `\`${dealerHand.join("  ")}\`` : `\`${dealerHand[0]}  ??\``, inline: false }
    ).setDescription(status).setFooter({ text: `bet: ${bet.toLocaleString()} coins` }).setTimestamp();
}

const bjRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
  new ButtonBuilder().setCustomId("bj_hit").setLabel("Hit").setStyle(ButtonStyle.Primary),
  new ButtonBuilder().setCustomId("bj_stand").setLabel("Stand").setStyle(ButtonStyle.Secondary),
);
const bjDisabled = new ActionRowBuilder<ButtonBuilder>().addComponents(
  new ButtonBuilder().setCustomId("bj_hit").setLabel("Hit").setStyle(ButtonStyle.Primary).setDisabled(true),
  new ButtonBuilder().setCustomId("bj_stand").setLabel("Stand").setStyle(ButtonStyle.Secondary).setDisabled(true),
);

// ── Stats button handler ──────────────────────────────────────────────────

async function handleStatsButton(interaction: ButtonInteraction): Promise<void> {
  const parts = interaction.customId.split("_");   // ["stats","ov","userId:guildId"]
  const type = parts[1];
  const encoded = parts[2] ?? "";
  const [rawUserId, rawGuildId] = encoded.split(":");
  const guildId = rawGuildId ?? interaction.guildId ?? "";
  const userId  = rawUserId === "0" ? "" : (rawUserId ?? "");

  // Only the stats owner can navigate (except lb/srv which are server-wide)
  if (userId && interaction.user.id !== userId) {
    await interaction.reply({ content: "this isn't your stats panel.", ephemeral: true }); return;
  }

  const guild = interaction.guild;

  if (type === "srv") {
    if (!guild) { await interaction.reply({ content: "guild not found.", ephemeral: true }); return; }
    await interaction.deferUpdate();
    const owner = await guild.fetchOwner().catch(() => null);
    const channels = guild.channels.cache;
    const embed = new EmbedBuilder().setColor(0x2b2d31)
      .setAuthor({ name: guild.name, iconURL: guild.iconURL({ size: 256 }) ?? undefined })
      .setThumbnail(guild.iconURL({ size: 256 }) ?? null)
      .addFields(
        { name: "id",       value: guild.id,                                                                          inline: true },
        { name: "owner",    value: owner ? owner.user.tag : "unknown",                                                inline: true },
        { name: "created",  value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:R>`,                              inline: true },
        { name: "members",  value: guild.memberCount.toLocaleString(),                                                 inline: true },
        { name: "channels", value: `${channels.filter((c) => c.type === 0).size} text  /  ${channels.filter((c) => c.type === 2).size} voice`, inline: true },
        { name: "roles",    value: `${guild.roles.cache.size}`,                                                        inline: true },
        { name: "boosts",   value: `level ${guild.premiumTier}  •  ${guild.premiumSubscriptionCount ?? 0} boosts`,    inline: true },
      ).setTimestamp();
    const row = userId ? statsRow(userId, guildId, "srv") : new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId(`stats_srv_0:${guildId}`).setLabel("Server").setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId(`stats_lb_0:${guildId}`).setLabel("Msg Leaderboard").setStyle(ButtonStyle.Secondary),
    );
    await interaction.editReply({ embeds: [embed], files: [], components: [row] });
    return;
  }

  if (type === "lb") {
    await interaction.deferUpdate();
    const embed = buildLBEmbed(guildId, (uid) => uid);
    const row = userId ? statsRow(userId, guildId, "lb") : new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId(`stats_srv_0:${guildId}`).setLabel("Server").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(`stats_lb_0:${guildId}`).setLabel("Msg Leaderboard").setStyle(ButtonStyle.Primary),
    );
    await interaction.editReply({ embeds: [embed], files: [], components: [row] });
    return;
  }

  // User-specific views (ov, msg, vc)
  if (!userId) { await interaction.reply({ content: "user context missing.", ephemeral: true }); return; }
  const targetUser = await interaction.client.users.fetch(userId).catch(() => null);
  if (!targetUser) { await interaction.reply({ content: "user not found.", ephemeral: true }); return; }

  await interaction.deferUpdate();

  const msgStats = getMessageStats(userId, guildId);
  const voiceStats = getVoiceStats(userId, guildId);
  const xpData = getUserXP(userId, guildId);
  const { level, currentXp, neededXp } = getXpProgress(xpData.xp);
  const msgRank = getMessageRank(userId, guildId);
  const voiceRank = getVoiceRank(userId, guildId);
  const msgHistory = getMessageDailyHistory(userId, guildId);
  const voiceHistory = getVoiceDailyHistory(userId, guildId);
  const row = statsRow(userId, guildId, type as "ov" | "msg" | "vc" | "lb" | "srv");

  if (type === "msg") {
    const embed = buildMessagesEmbed(userId, guildId, guild, targetUser, msgStats, msgHistory);
    await interaction.editReply({ embeds: [embed], files: [], components: [row] });
  } else if (type === "vc") {
    const embed = buildVoiceEmbed(targetUser, voiceStats, voiceHistory);
    await interaction.editReply({ embeds: [embed], files: [], components: [row] });
  } else {
    // Overview — try image, fallback to embed
    try {
      const member = await guild?.members.fetch(userId).catch(() => null);
      const topChannels = msgStats.topChannels.map((c) => ({
        name: guild?.channels.cache.get(c.channelId)?.name ?? c.channelId.slice(-4),
        count: c.count,
      }));
      const cardData: StatsCardData = {
        username: targetUser.username, discriminator: targetUser.discriminator,
        avatarUrl: targetUser.displayAvatarURL({ extension: "png", size: 128 }),
        createdAt: targetUser.createdAt, joinedAt: member?.joinedAt ?? null,
        msgRank, voiceRank,
        msgDay1: msgStats.day1, msgDay7: msgStats.day7, msgDay14: msgStats.day14,
        voiceDay1Ms: voiceStats.day1, voiceDay7Ms: voiceStats.day7, voiceDay14Ms: voiceStats.day14,
        topChannels, xpLevel: level, xpCurrent: currentXp, xpNeeded: neededXp,
        msgHistory, voiceHistory,
      };
      const imageBuffer = await generateStatsCard(cardData);
      const attachment = new AttachmentBuilder(imageBuffer, { name: "stats.png" });
      await interaction.editReply({ files: [attachment], embeds: [], components: [row] });
    } catch {
      const embed = buildOverviewEmbed(targetUser, msgStats, voiceStats, xpData, level, currentXp, neededXp, msgRank, voiceRank);
      await interaction.editReply({ embeds: [embed], files: [], components: [row] });
    }
  }
}

// ── Economy button handler ────────────────────────────────────────────────

async function handleEcoButton(interaction: ButtonInteraction): Promise<void> {
  const parts = interaction.customId.split("_");  // ["eco","dep","userId:guildId"]
  const type = parts[1];
  const encoded = parts[2] ?? "";
  const [userId, guildId] = encoded.split(":");

  if (interaction.user.id !== userId) {
    await interaction.reply({ content: "this isn't your balance panel.", ephemeral: true }); return;
  }

  if (type === "shop") {
    const { SHOP_ITEMS } = await import("../store.js");
    const lines = SHOP_ITEMS.map((i) => `**${i.name}**  —  ${i.price.toLocaleString()} coins\n${i.description}`);
    await interaction.reply({
      embeds: [new EmbedBuilder().setColor(0xf0b132).setTitle("shop").setDescription(lines.join("\n\n")).setFooter({ text: "use ,buy <name> to purchase" }).setTimestamp()],
      ephemeral: true,
    });
    return;
  }

  if (type === "lb") {
    const top = getTopUsers(guildId, 10);
    const lines = top.map((u, i) => `\`${String(i + 1).padStart(2)}\`  <@${u.userId}>  —  **${(u.balance + u.bank).toLocaleString()}**`);
    await interaction.reply({
      embeds: [new EmbedBuilder().setColor(0xf0b132).setTitle("economy leaderboard").setDescription(lines.length > 0 ? lines.join("\n") : "no data yet.").setTimestamp()],
      ephemeral: false,
    });
    return;
  }

  await interaction.deferUpdate();
  const eco = getEconomyUser(userId, guildId);
  const target = await interaction.client.users.fetch(userId).catch(() => null);
  if (!target) return;

  if (type === "dep") {
    if (eco.balance === 0) {
      await interaction.followUp({ content: "nothing to deposit — wallet is empty.", ephemeral: true }); return;
    }
    setEconomyUser(userId, guildId, { bank: eco.bank + eco.balance, balance: 0 });
    const updated = getEconomyUser(userId, guildId);
    await interaction.editReply({ embeds: [buildBalanceEmbed(target, updated)], components: [balanceRow(userId, guildId)] });
  } else if (type === "wit") {
    if (eco.bank === 0) {
      await interaction.followUp({ content: "nothing to withdraw — bank is empty.", ephemeral: true }); return;
    }
    setEconomyUser(userId, guildId, { balance: eco.balance + eco.bank, bank: 0 });
    const updated = getEconomyUser(userId, guildId);
    await interaction.editReply({ embeds: [buildBalanceEmbed(target, updated)], components: [balanceRow(userId, guildId)] });
  }
}

// ── XP button handler ─────────────────────────────────────────────────────

async function handleXPButton(interaction: ButtonInteraction): Promise<void> {
  const parts = interaction.customId.split("_");
  const type = parts[1];    // "lb" or "st"
  const encoded = parts[2] ?? "";

  if (type === "lb") {
    const guildId = encoded;
    const top = getXPLeaderboard(guildId, 10);
    const lines = top.map((u, i) => {
      const { level } = getXpProgress(u.xp);
      return `\`${String(i + 1).padStart(2)}\`  <@${u.userId}>  —  level **${level}**  •  **${u.xp.toLocaleString()} xp**`;
    });
    await interaction.reply({
      embeds: [new EmbedBuilder().setColor(0x6c5ce7).setTitle("xp leaderboard").setDescription(lines.join("\n") || "no data yet.").setTimestamp()],
      ephemeral: false,
    });
  } else if (type === "st") {
    // Open stats for target user
    const [userId, guildId] = encoded.split(":");
    const targetUser = await interaction.client.users.fetch(userId).catch(() => null);
    if (!targetUser) { await interaction.reply({ content: "user not found.", ephemeral: true }); return; }
    await interaction.deferReply();
    const msgStats = getMessageStats(userId, guildId);
    const voiceStats = getVoiceStats(userId, guildId);
    const xpData = getUserXP(userId, guildId);
    const { level, currentXp, neededXp } = getXpProgress(xpData.xp);
    const msgRank = getMessageRank(userId, guildId);
    const voiceRank = getVoiceRank(userId, guildId);
    const msgHistory = getMessageDailyHistory(userId, guildId);
    const voiceHistory = getVoiceDailyHistory(userId, guildId);
    const row = statsRow(userId, guildId, "ov");
    try {
      const member = await interaction.guild?.members.fetch(userId).catch(() => null);
      const topChannels = msgStats.topChannels.map((c) => ({
        name: interaction.guild?.channels.cache.get(c.channelId)?.name ?? c.channelId.slice(-4),
        count: c.count,
      }));
      const cardData: StatsCardData = {
        username: targetUser.username, discriminator: targetUser.discriminator,
        avatarUrl: targetUser.displayAvatarURL({ extension: "png", size: 128 }),
        createdAt: targetUser.createdAt, joinedAt: member?.joinedAt ?? null,
        msgRank, voiceRank,
        msgDay1: msgStats.day1, msgDay7: msgStats.day7, msgDay14: msgStats.day14,
        voiceDay1Ms: voiceStats.day1, voiceDay7Ms: voiceStats.day7, voiceDay14Ms: voiceStats.day14,
        topChannels, xpLevel: level, xpCurrent: currentXp, xpNeeded: neededXp,
        msgHistory, voiceHistory,
      };
      const imageBuffer = await generateStatsCard(cardData);
      await interaction.editReply({ files: [new AttachmentBuilder(imageBuffer, { name: "stats.png" })], components: [row] });
    } catch {
      const embed = buildOverviewEmbed(targetUser, msgStats, voiceStats, xpData, level, currentXp, neededXp, msgRank, voiceRank);
      await interaction.editReply({ embeds: [embed], components: [row] });
    }
  }
}

// ── Giveaway button handler ───────────────────────────────────────────────

async function handleGiveawayButton(interaction: ButtonInteraction): Promise<void> {
  if (!interaction.member || !(interaction.member as any).permissions?.has?.("ManageGuild")) {
    await interaction.reply({ content: "you need **Manage Server** permission.", ephemeral: true }); return;
  }
  const parts = interaction.customId.split("_");
  const type = parts[1];  // "end" or "reroll"
  const encoded = parts[2] ?? "";
  const colonIdx = encoded.indexOf(":");
  const guildId = encoded.slice(0, colonIdx);
  const msgId = encoded.slice(colonIdx + 1);

  const giveaway = findGiveawayByMessageId(guildId, msgId);
  if (!giveaway) { await interaction.reply({ content: "giveaway not found.", ephemeral: true }); return; }

  await interaction.deferUpdate();
  const client = getClient();
  if (type === "end") {
    if (giveaway.ended) { await interaction.followUp({ content: "already ended.", ephemeral: true }); return; }
    await endGiveaway(client, giveaway);
  } else {
    giveaway.ended = false;
    await endGiveaway(client, giveaway, true);
  }
  // Disable the buttons after action
  const disabledRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`ga_end_${guildId}:${msgId}`).setLabel(`End — ${giveaway.prize.slice(0, 20)}`).setStyle(ButtonStyle.Danger).setDisabled(true),
    new ButtonBuilder().setCustomId(`ga_reroll_${guildId}:${msgId}`).setLabel("Reroll").setStyle(ButtonStyle.Secondary).setDisabled(true),
  );
  await interaction.editReply({ components: [disabledRow] }).catch(() => null);
}

// ── Main handler ──────────────────────────────────────────────────────────

export const event = {
  name: Events.InteractionCreate,
  once: false,
  async execute(interaction: Interaction): Promise<void> {

    // ── Slash commands ─────────────────────────────────────────────────────
    if (interaction.isChatInputCommand()) {
      if (interaction.commandName !== "commands" && interaction.commandName !== "cmds") return;
      try { await executeCommands(interaction); }
      catch (err) {
        logger.error({ err }, "/commands error");
        const msg = { content: "an error occurred.", ephemeral: true };
        if (interaction.replied || interaction.deferred) await interaction.followUp(msg);
        else await interaction.reply(msg);
      }
      return;
    }

    // ── Button interactions ────────────────────────────────────────────────
    if (interaction.isButton()) {
      const { customId } = interaction;
      const btn = interaction as ButtonInteraction;

      // TicTacToe
      if (customId.startsWith("ttt_")) {
        try { await handleTTTButton(btn); } catch (err) { logger.warn({ err }, "TTT button error"); }
        return;
      }

      // Blackjack
      if (customId === "bj_hit" || customId === "bj_stand") {
        const game = getBJGame(btn.message.id);
        if (!game) { await btn.reply({ content: "game not found.", ephemeral: true }); return; }
        if (btn.user.id !== game.userId) { await btn.reply({ content: "this isn't your game.", ephemeral: true }); return; }
        try {
          if (customId === "bj_hit") {
            game.playerHand.push(game.deck.pop()!);
            const total = handTotal(game.playerHand);
            if (total > 21) {
              deleteBJGame(btn.message.id);
              await btn.update({ embeds: [bjEmbed(game.playerHand, game.dealerHand, game.bet, `bust — you hit **${total}**  •  lost **${game.bet.toLocaleString()} coins**`, 0xc0392b, true)], components: [bjDisabled] });
            } else if (total === 21) {
              let dt = handTotal(game.dealerHand);
              while (dt < 17) { game.dealerHand.push(game.deck.pop()!); dt = handTotal(game.dealerHand); }
              deleteBJGame(btn.message.id);
              const eco = getEconomyUser(game.userId, game.guildId);
              if (dt > 21 || total > dt) {
                setEconomyUser(game.userId, game.guildId, { balance: eco.balance + game.bet * 2 });
                await btn.update({ embeds: [bjEmbed(game.playerHand, game.dealerHand, game.bet, `you win  —  ${total} vs ${dt > 21 ? "bust" : dt}  •  **+${game.bet.toLocaleString()} coins**`, 0x27ae60, true)], components: [bjDisabled] });
              } else if (total === dt) {
                setEconomyUser(game.userId, game.guildId, { balance: eco.balance + game.bet });
                await btn.update({ embeds: [bjEmbed(game.playerHand, game.dealerHand, game.bet, `push  —  ${total} vs ${dt}  •  bet returned`, 0xf0b132, true)], components: [bjDisabled] });
              } else {
                await btn.update({ embeds: [bjEmbed(game.playerHand, game.dealerHand, game.bet, `dealer wins  —  ${total} vs ${dt}  •  lost **${game.bet.toLocaleString()} coins**`, 0xc0392b, true)], components: [bjDisabled] });
              }
            } else {
              await btn.update({ embeds: [bjEmbed(game.playerHand, game.dealerHand, game.bet, `total: **${total}** — hit or stand?`, 0x2b2d31)], components: [bjRow] });
            }
          } else {
            let dt = handTotal(game.dealerHand);
            while (dt < 17) { game.dealerHand.push(game.deck.pop()!); dt = handTotal(game.dealerHand); }
            const pt = handTotal(game.playerHand);
            deleteBJGame(btn.message.id);
            const eco = getEconomyUser(game.userId, game.guildId);
            if (dt > 21 || pt > dt) {
              setEconomyUser(game.userId, game.guildId, { balance: eco.balance + game.bet * 2 });
              await btn.update({ embeds: [bjEmbed(game.playerHand, game.dealerHand, game.bet, `you win  —  ${pt} vs ${dt > 21 ? "bust" : dt}  •  **+${game.bet.toLocaleString()} coins**`, 0x27ae60, true)], components: [bjDisabled] });
            } else if (pt === dt) {
              setEconomyUser(game.userId, game.guildId, { balance: eco.balance + game.bet });
              await btn.update({ embeds: [bjEmbed(game.playerHand, game.dealerHand, game.bet, `push  —  ${pt} vs ${dt}  •  bet returned`, 0xf0b132, true)], components: [bjDisabled] });
            } else {
              await btn.update({ embeds: [bjEmbed(game.playerHand, game.dealerHand, game.bet, `dealer wins  —  ${pt} vs ${dt}  •  lost **${game.bet.toLocaleString()} coins**`, 0xc0392b, true)], components: [bjDisabled] });
            }
          }
        } catch (err) {
          logger.warn({ err }, "Blackjack button error");
          deleteBJGame(btn.message.id);
          if (!btn.replied) await btn.reply({ content: "an error occurred.", ephemeral: true });
        }
        return;
      }

      // Stats navigation
      if (customId.startsWith("stats_")) {
        try { await handleStatsButton(btn); } catch (err) { logger.warn({ err }, "Stats button error"); }
        return;
      }

      // Economy buttons (balance panel)
      if (customId.startsWith("eco_")) {
        try { await handleEcoButton(btn); } catch (err) { logger.warn({ err }, "Eco button error"); }
        return;
      }

      // XP / rank buttons
      if (customId.startsWith("xp_")) {
        try { await handleXPButton(btn); } catch (err) { logger.warn({ err }, "XP button error"); }
        return;
      }

      // Music NowPlaying buttons
      if (customId === "music_pause" || customId === "music_skip" || customId === "music_stop") {
        const guildId = btn.guildId;
        if (!guildId) { await btn.reply({ content: "guild not found.", ephemeral: true }); return; }
        const q = getQueue(guildId);
        if (!q?.current) { await btn.reply({ content: "nothing is playing.", ephemeral: true }); return; }
        await btn.deferUpdate();
        if (customId === "music_pause") {
          const paused = q.player.pause();
          await btn.followUp({ content: paused ? "paused." : "already paused.", ephemeral: true });
        } else if (customId === "music_skip") {
          const title = q.current.title;
          q.player.stop();
          await btn.followUp({ content: `skipped **${title}**.`, ephemeral: true });
        } else {
          q.tracks = []; q.loop = "off";
          deleteQueue(guildId);
          await btn.followUp({ content: "stopped and left.", ephemeral: true });
        }
        return;
      }

      // Giveaway buttons
      if (customId.startsWith("ga_")) {
        try { await handleGiveawayButton(btn); } catch (err) { logger.warn({ err }, "Giveaway button error"); }
        return;
      }

      // Reaction Roles
      if (customId.startsWith("rr_")) {
        try { await handleReactRoleButton(btn); } catch (err) { logger.warn({ err }, "ReactRole button error"); }
        return;
      }

      // Ticket buttons
      if (customId === "ticket_open") {
        const guild = interaction.guild;
        if (!guild) { await btn.reply({ content: "guild not found.", ephemeral: true }); return; }
        const topics = getGuildSettings(guild.id).ticketConfig?.topics ?? [];
        if (topics.length > 0) {
          await btn.reply({
            content: "**What's your ticket about?** Select a topic to continue.",
            components: [topicSelectRow(topics)],
            ephemeral: true,
          });
        } else {
          await btn.showModal(ticketOpenModal());
        }
        return;
      }

      if (customId.startsWith("ticket_close_")) {
        const chId = customId.replace("ticket_close_", "");
        const guild = interaction.guild;
        if (!guild) return;
        const ch = guild.channels.cache.get(chId);
        if (!ch) { await btn.reply({ content: "ticket channel not found.", ephemeral: true }); return; }
        await btn.deferUpdate().catch(() => null);
        await closeTicket(ch as any, btn.user.tag, guild);
        return;
      }

      if (customId.startsWith("ticket_claim_")) {
        const chId = customId.replace("ticket_claim_", "");
        const { TextChannel } = await import("discord.js");
        const guild = interaction.guild;
        if (!guild) return;
        const ticketCh = guild.channels.cache.get(chId) as any;
        const existing = updateTicket(chId, { claimedBy: btn.user.id });
        if (ticketCh) await ticketCh.setName(ticketCh.name.replace(/^ticket-/, "claimed-")).catch(() => null);
        await btn.reply({ content: `✋ ${btn.user} **claimed** this ticket.` });
        return;
      }

      if (customId.startsWith("ticket_transcript_")) {
        const chId = customId.replace("ticket_transcript_", "");
        await handleTranscriptButton(btn, chId);
        return;
      }

      // VoiceMaster buttons
      if (customId.startsWith("vm_")) {
        const guild = interaction.guild;
        if (!guild) return;
        const member = await guild.members.fetch(btn.user.id).catch(() => null);
        const voiceChannel = member?.voice.channel as VoiceChannel | null;
        if (!voiceChannel) { await btn.reply({ content: "you're not in a voice channel.", ephemeral: true }); return; }
        if (!isVoicemasterChannel(voiceChannel.id)) { await btn.reply({ content: "this isn't a VoiceMaster channel.", ephemeral: true }); return; }

        // ── vm_claim: bypass ownership check ──────────────────────────────
        if (customId === "vm_claim") {
          const currentOwnerId = getVoicemasterOwner(voiceChannel.id);
          if (currentOwnerId === btn.user.id) {
            await btn.reply({ content: "👑 you're already the owner of this channel.", ephemeral: true }); return;
          }
          if (voiceChannel.members.has(currentOwnerId ?? "")) {
            await btn.reply({ content: "the owner is still in the channel — you can't claim it yet.", ephemeral: true }); return;
          }
          try {
            addVoicemasterChannel(voiceChannel.id, btn.user.id);
            clearVcBans(voiceChannel.id);
            await voiceChannel.permissionOverwrites.edit(btn.user.id, {
              ManageChannels: true, MuteMembers: true, DeafenMembers: true, MoveMembers: true,
            });
            if (currentOwnerId) await voiceChannel.permissionOverwrites.delete(currentOwnerId).catch(() => null);
            await voiceChannel.setName(`${member?.displayName ?? btn.user.username}'s Channel`).catch(() => null);
            await btn.reply({ content: `👑 you've claimed **${voiceChannel.name}**! All previous bans have been cleared.` });
          } catch (err) {
            logger.warn({ err }, "vm_claim error");
            if (!btn.replied && !btn.deferred) await btn.reply({ content: "failed to claim. check my permissions.", ephemeral: true });
          }
          return;
        }

        // All other buttons require ownership
        const ownerId = getVoicemasterOwner(voiceChannel.id);
        if (ownerId !== btn.user.id) { await btn.reply({ content: "you can only control **your own** voice channel.", ephemeral: true }); return; }

        try {
          switch (customId) {
            case "vm_lock":
              await voiceChannel.permissionOverwrites.edit(guild.roles.everyone, { Connect: false });
              await btn.reply({ content: "🔒 channel **locked** — new joins are blocked.", ephemeral: true }); break;
            case "vm_unlock":
              await voiceChannel.permissionOverwrites.edit(guild.roles.everyone, { Connect: null });
              await btn.reply({ content: "🔓 channel **unlocked** — anyone can join.", ephemeral: true }); break;
            case "vm_hide":
              await voiceChannel.permissionOverwrites.edit(guild.roles.everyone, { ViewChannel: false });
              await btn.reply({ content: "👻 channel **hidden** — it won't appear in the list.", ephemeral: true }); break;
            case "vm_show":
              await voiceChannel.permissionOverwrites.edit(guild.roles.everyone, { ViewChannel: null });
              await btn.reply({ content: "👁️ channel **revealed** — it's visible again.", ephemeral: true }); break;
            case "vm_rename": {
              const modal = new ModalBuilder().setCustomId("vm_rename_modal").setTitle("Rename Your Channel");
              modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(
                new TextInputBuilder().setCustomId("vm_rename_input").setLabel("New channel name").setStyle(TextInputStyle.Short).setMinLength(1).setMaxLength(100).setPlaceholder(`${member?.displayName}'s Channel`),
              ));
              await btn.showModal(modal); break;
            }
            case "vm_limit": {
              const modal = new ModalBuilder().setCustomId("vm_limit_modal").setTitle("Set User Limit");
              modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(
                new TextInputBuilder().setCustomId("vm_limit_input").setLabel("User limit (0 = unlimited, max 99)").setStyle(TextInputStyle.Short).setMinLength(1).setMaxLength(2).setPlaceholder("0"),
              ));
              await btn.showModal(modal); break;
            }
            case "vm_kick": {
              const others = voiceChannel.members.filter((m) => m.id !== btn.user.id);
              if (others.size === 0) { await btn.reply({ content: "no other members in your channel.", ephemeral: true }); return; }
              const options = others.map((m) => ({ label: m.displayName, value: m.id })).slice(0, 25);
              await btn.reply({
                content: "✂️ **Kick from VC** — select a member to remove:",
                components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
                  new StringSelectMenuBuilder().setCustomId("vm_kick_select").setPlaceholder("select a member to kick").addOptions(options),
                )],
                ephemeral: true,
              });
              break;
            }
            case "vm_ban": {
              const others = voiceChannel.members.filter((m) => m.id !== btn.user.id);
              if (others.size === 0) { await btn.reply({ content: "no other members in your channel to ban.", ephemeral: true }); return; }
              const options = others.map((m) => ({ label: m.displayName, value: m.id })).slice(0, 25);
              await btn.reply({
                content: "⛔ **Ban from VC** — select a member to ban (they'll be kicked and can't rejoin):",
                components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
                  new StringSelectMenuBuilder().setCustomId("vm_ban_select").setPlaceholder("select a member to ban").addOptions(options),
                )],
                ephemeral: true,
              });
              break;
            }
            case "vm_unban": {
              const banned = getVcBans(voiceChannel.id);
              if (banned.length === 0) { await btn.reply({ content: "no users are currently banned from your channel.", ephemeral: true }); return; }
              const opts = await Promise.all(banned.slice(0, 25).map(async (id) => {
                const m = await guild.members.fetch(id).catch(() => null);
                return { label: m?.displayName ?? `Unknown (${id.slice(0, 8)}…)`, value: id };
              }));
              await btn.reply({
                content: "✅ **Unban from VC** — select a member to lift the ban:",
                components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
                  new StringSelectMenuBuilder().setCustomId("vm_unban_select").setPlaceholder("select a member to unban").addOptions(opts),
                )],
                ephemeral: true,
              });
              break;
            }
          }
        } catch (err) {
          logger.warn({ err }, "VoiceMaster button error");
          if (!btn.replied && !btn.deferred) await btn.reply({ content: "failed. check my permissions.", ephemeral: true });
        }
        return;
      }
    }

    // ── Ticket: topic select menu ──────────────────────────────────────────
    if (interaction.isStringSelectMenu() && interaction.customId === "ticket_topic") {
      const topic = interaction.values[0];
      await interaction.showModal(ticketOpenModal(topic));
      return;
    }

    // ── Ticket: modal submit ───────────────────────────────────────────────
    if (interaction.isModalSubmit() &&
        (interaction.customId === "ticket_modal" || interaction.customId.startsWith("ticket_modal_"))) {
      const subject = interaction.fields.getTextInputValue("ticket_subject");
      let topic: string | undefined;
      if (interaction.customId.startsWith("ticket_modal_")) {
        const encoded = interaction.customId.replace("ticket_modal_", "");
        try { topic = Buffer.from(encoded, "base64").toString("utf-8"); } catch { topic = undefined; }
      }
      const guild = interaction.guild;
      if (!guild) { await interaction.reply({ content: "guild not found.", ephemeral: true }); return; }
      await interaction.deferReply({ ephemeral: true });
      const ch = await openTicket(guild.id, guild, interaction.user.id, interaction.user.username, subject, topic);
      if (!ch) {
        await interaction.editReply(
          "couldn't create ticket — you may already have one open, be blacklisted, or the system isn't configured.",
        );
      } else {
        await interaction.editReply(`✅ your ticket has been created: ${ch}`);
      }
      return;
    }

    // ── Modal submissions ──────────────────────────────────────────────────
    if (interaction.isModalSubmit() && interaction.customId.startsWith("vm_")) {
      const guild = interaction.guild;
      if (!guild) return;
      const member = await guild.members.fetch(interaction.user.id).catch(() => null);
      const voiceChannel = member?.voice.channel as VoiceChannel | null;
      if (!voiceChannel || getVoicemasterOwner(voiceChannel.id) !== interaction.user.id) {
        await interaction.reply({ content: "you're not in your voicemaster channel.", ephemeral: true }); return;
      }
      try {
        if (interaction.customId === "vm_rename_modal") {
          const name = interaction.fields.getTextInputValue("vm_rename_input").trim();
          await voiceChannel.setName(name);
          await interaction.reply({ content: `channel renamed to **${name}**.`, ephemeral: true });
        } else if (interaction.customId === "vm_limit_modal") {
          const limit = parseInt(interaction.fields.getTextInputValue("vm_limit_input").trim(), 10);
          if (isNaN(limit) || limit < 0 || limit > 99) { await interaction.reply({ content: "invalid limit (0–99).", ephemeral: true }); return; }
          await voiceChannel.setUserLimit(limit);
          await interaction.reply({ content: `user limit set to **${limit === 0 ? "unlimited" : limit}**.`, ephemeral: true });
        }
      } catch (err) {
        logger.warn({ err }, "VoiceMaster modal error");
        await interaction.reply({ content: "failed to apply change.", ephemeral: true });
      }
      return;
    }

    // ── Select menu (Help categories) ──────────────────────────────────────
    if (interaction.isStringSelectMenu() && interaction.customId === "help_cat") {
      const sel = interaction as StringSelectMenuInteraction;
      const category = sel.values[0] as Category;
      const guildId = sel.guildId ?? "";
      const settings = guildId ? getGuildSettings(guildId) : null;
      const prefix = settings?.prefix ?? ",";
      const botName = sel.client.user?.username ?? "bot";
      const avatarURL = sel.client.user?.displayAvatarURL() ?? undefined;
      const embed = buildCategoryEmbed(category, prefix, botName, avatarURL);
      await sel.update({ embeds: [embed], components: [helpSelectMenu(category)] });
      return;
    }

    // ── Select menu (VoiceMaster kick) ─────────────────────────────────────
    if (interaction.isStringSelectMenu() && interaction.customId === "vm_kick_select") {
      const guild = interaction.guild;
      if (!guild) return;
      const member = await guild.members.fetch(interaction.user.id).catch(() => null);
      const voiceChannel = member?.voice.channel as VoiceChannel | null;
      if (!voiceChannel || getVoicemasterOwner(voiceChannel.id) !== interaction.user.id) {
        await interaction.update({ content: "you're not in your voicemaster channel.", components: [] }); return;
      }
      const target = voiceChannel.members.get(interaction.values[0]);
      if (!target) { await interaction.update({ content: "member no longer in channel.", components: [] }); return; }
      try {
        await target.voice.disconnect();
        await interaction.update({ content: `✂️ **${target.displayName}** was removed from the channel.`, components: [] });
      } catch {
        await interaction.update({ content: "couldn't remove that member.", components: [] });
      }
      return;
    }

    // ── Select menu (VoiceMaster ban) ──────────────────────────────────────
    if (interaction.isStringSelectMenu() && interaction.customId === "vm_ban_select") {
      const guild = interaction.guild;
      if (!guild) return;
      const member = await guild.members.fetch(interaction.user.id).catch(() => null);
      const voiceChannel = member?.voice.channel as VoiceChannel | null;
      if (!voiceChannel || getVoicemasterOwner(voiceChannel.id) !== interaction.user.id) {
        await interaction.update({ content: "you're not in your voicemaster channel.", components: [] }); return;
      }
      const targetId = interaction.values[0];
      const target = await guild.members.fetch(targetId).catch(() => null);
      if (!target) { await interaction.update({ content: "member not found.", components: [] }); return; }
      try {
        await voiceChannel.permissionOverwrites.edit(targetId, { Connect: false });
        addVcBan(voiceChannel.id, targetId);
        if (target.voice.channelId === voiceChannel.id) await target.voice.disconnect().catch(() => null);
        await interaction.update({
          content: `⛔ **${target.displayName}** has been banned from your voice channel.`,
          components: [],
        });
      } catch {
        await interaction.update({ content: "couldn't ban that member.", components: [] });
      }
      return;
    }

    // ── Select menu (VoiceMaster unban) ────────────────────────────────────
    if (interaction.isStringSelectMenu() && interaction.customId === "vm_unban_select") {
      const guild = interaction.guild;
      if (!guild) return;
      const member = await guild.members.fetch(interaction.user.id).catch(() => null);
      const voiceChannel = member?.voice.channel as VoiceChannel | null;
      if (!voiceChannel || getVoicemasterOwner(voiceChannel.id) !== interaction.user.id) {
        await interaction.update({ content: "you're not in your voicemaster channel.", components: [] }); return;
      }
      const targetId = interaction.values[0];
      const target = await guild.members.fetch(targetId).catch(() => null);
      try {
        await voiceChannel.permissionOverwrites.delete(targetId).catch(() => null);
        removeVcBan(voiceChannel.id, targetId);
        await interaction.update({
          content: `✅ **${target?.displayName ?? targetId}** has been unbanned from your voice channel.`,
          components: [],
        });
      } catch {
        await interaction.update({ content: "couldn't unban that member.", components: [] });
      }
      return;
    }
  },
};
