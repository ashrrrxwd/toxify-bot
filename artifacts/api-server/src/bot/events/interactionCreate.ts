import {
  Events,
  Interaction,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonInteraction,
  VoiceChannel,
} from "discord.js";
import { execute as executeCommands } from "../commands/slash/commands.js";
import { getVoicemasterOwner, getBJGame, deleteBJGame, setEconomyUser, getEconomyUser } from "../store.js";
import { handleTTTButton } from "../commands/prefix/tictactoe.js";
import { logger } from "../../lib/logger.js";

// ── Blackjack helpers ──────────────────────────────────────────────────────

function cardValue(card: string): number {
  const rank = card.replace(/[♠️♥️♦️♣️]/g, "").trim();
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

import { EmbedBuilder, ButtonBuilder, ButtonStyle } from "discord.js";

function bjEmbed(playerHand: string[], dealerHand: string[], bet: number, status: string, color: number, showDealer = false): EmbedBuilder {
  return new EmbedBuilder().setColor(color).setTitle("🃏 Blackjack")
    .addFields(
      { name: `Your Hand (${handTotal(playerHand)})`, value: playerHand.join(" "), inline: false },
      { name: `Dealer's Hand${showDealer ? ` (${handTotal(dealerHand)})` : ""}`, value: showDealer ? dealerHand.join(" ") : `${dealerHand[0]} 🂠`, inline: false }
    ).setDescription(status).setFooter({ text: `Bet: ${bet.toLocaleString()} coins` }).setTimestamp();
}

const bjRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
  new ButtonBuilder().setCustomId("bj_hit").setLabel("Hit").setStyle(ButtonStyle.Primary).setEmoji("🃏"),
  new ButtonBuilder().setCustomId("bj_stand").setLabel("Stand").setStyle(ButtonStyle.Secondary).setEmoji("✋"),
);

const bjDisabled = new ActionRowBuilder<ButtonBuilder>().addComponents(
  new ButtonBuilder().setCustomId("bj_hit").setLabel("Hit").setStyle(ButtonStyle.Primary).setEmoji("🃏").setDisabled(true),
  new ButtonBuilder().setCustomId("bj_stand").setLabel("Stand").setStyle(ButtonStyle.Secondary).setEmoji("✋").setDisabled(true),
);

// ── Main handler ───────────────────────────────────────────────────────────

export const event = {
  name: Events.InteractionCreate,
  once: false,
  async execute(interaction: Interaction): Promise<void> {

    // ── Slash commands (/commands /cmds) ───────────────────────────────────
    if (interaction.isChatInputCommand()) {
      if (interaction.commandName !== "commands" && interaction.commandName !== "cmds") return;
      try {
        await executeCommands(interaction);
      } catch (err) {
        logger.error({ err }, "/commands error");
        const msg = { content: "An error occurred.", ephemeral: true };
        if (interaction.replied || interaction.deferred) await interaction.followUp(msg);
        else await interaction.reply(msg);
      }
      return;
    }

    // ── Button interactions ────────────────────────────────────────────────
    if (interaction.isButton()) {
      const { customId } = interaction;

      // TicTacToe
      if (customId.startsWith("ttt_")) {
        try { await handleTTTButton(interaction as ButtonInteraction); }
        catch (err) { logger.warn({ err }, "TTT button error"); }
        return;
      }

      // Blackjack
      if (customId === "bj_hit" || customId === "bj_stand") {
        const game = getBJGame(interaction.message.id);
        if (!game) { await interaction.reply({ content: "❌ Game not found.", ephemeral: true }); return; }
        if (interaction.user.id !== game.userId) {
          await interaction.reply({ content: "❌ This isn't your game!", ephemeral: true }); return;
        }
        try {
          if (customId === "bj_hit") {
            game.playerHand.push(game.deck.pop()!);
            const total = handTotal(game.playerHand);
            if (total > 21) {
              deleteBJGame(interaction.message.id);
              await interaction.update({ embeds: [bjEmbed(game.playerHand, game.dealerHand, game.bet, `💥 **Bust!** You hit **${total}**. Lost **${game.bet.toLocaleString()} coins**.`, 0xe74c3c, true)], components: [bjDisabled] });
            } else if (total === 21) {
              // Auto-stand on 21
              let dealerTotal = handTotal(game.dealerHand);
              while (dealerTotal < 17) { game.dealerHand.push(game.deck.pop()!); dealerTotal = handTotal(game.dealerHand); }
              deleteBJGame(interaction.message.id);
              const eco = getEconomyUser(game.userId, game.guildId);
              if (dealerTotal > 21 || total > dealerTotal) {
                setEconomyUser(game.userId, game.guildId, { balance: eco.balance + game.bet * 2 });
                await interaction.update({ embeds: [bjEmbed(game.playerHand, game.dealerHand, game.bet, `🎉 **You win! ${total} vs ${dealerTotal > 21 ? "Bust" : dealerTotal}** — Won **${game.bet.toLocaleString()} coins**!`, 0x2ecc71, true)], components: [bjDisabled] });
              } else if (total === dealerTotal) {
                setEconomyUser(game.userId, game.guildId, { balance: eco.balance + game.bet });
                await interaction.update({ embeds: [bjEmbed(game.playerHand, game.dealerHand, game.bet, `🤝 **Push! ${total} vs ${dealerTotal}** — Bet returned.`, 0xf1c40f, true)], components: [bjDisabled] });
              } else {
                await interaction.update({ embeds: [bjEmbed(game.playerHand, game.dealerHand, game.bet, `😔 **Dealer wins! ${total} vs ${dealerTotal}** — Lost **${game.bet.toLocaleString()} coins**.`, 0xe74c3c, true)], components: [bjDisabled] });
              }
            } else {
              await interaction.update({ embeds: [bjEmbed(game.playerHand, game.dealerHand, game.bet, `Your total: **${total}** — Hit or Stand?`, 0x5865f2)], components: [bjRow] });
            }
          } else {
            // Stand — dealer draws to 17
            let dealerTotal = handTotal(game.dealerHand);
            while (dealerTotal < 17) { game.dealerHand.push(game.deck.pop()!); dealerTotal = handTotal(game.dealerHand); }
            const playerTotal = handTotal(game.playerHand);
            deleteBJGame(interaction.message.id);
            const eco = getEconomyUser(game.userId, game.guildId);
            if (dealerTotal > 21 || playerTotal > dealerTotal) {
              setEconomyUser(game.userId, game.guildId, { balance: eco.balance + game.bet * 2 });
              await interaction.update({ embeds: [bjEmbed(game.playerHand, game.dealerHand, game.bet, `🎉 **You win! ${playerTotal} vs ${dealerTotal > 21 ? "Bust" : dealerTotal}** — Won **${game.bet.toLocaleString()} coins**!`, 0x2ecc71, true)], components: [bjDisabled] });
            } else if (playerTotal === dealerTotal) {
              setEconomyUser(game.userId, game.guildId, { balance: eco.balance + game.bet });
              await interaction.update({ embeds: [bjEmbed(game.playerHand, game.dealerHand, game.bet, `🤝 **Push! ${playerTotal} vs ${dealerTotal}** — Bet returned.`, 0xf1c40f, true)], components: [bjDisabled] });
            } else {
              await interaction.update({ embeds: [bjEmbed(game.playerHand, game.dealerHand, game.bet, `😔 **Dealer wins! ${playerTotal} vs ${dealerTotal}** — Lost **${game.bet.toLocaleString()} coins**.`, 0xe74c3c, true)], components: [bjDisabled] });
            }
          }
        } catch (err) {
          logger.warn({ err }, "Blackjack button error");
          deleteBJGame(interaction.message.id);
          if (!interaction.replied) await interaction.reply({ content: "❌ An error occurred.", ephemeral: true });
        }
        return;
      }

      // VoiceMaster buttons
      if (customId.startsWith("vm_")) {
        const guild = interaction.guild;
        if (!guild) return;
        const member = await guild.members.fetch(interaction.user.id).catch(() => null);
        const voiceChannel = member?.voice.channel as VoiceChannel | null;
        if (!voiceChannel) { await interaction.reply({ content: "❌ You're not in a voice channel!", ephemeral: true }); return; }
        const ownerId = getVoicemasterOwner(voiceChannel.id);
        if (ownerId !== interaction.user.id) { await interaction.reply({ content: "❌ You can only control **your own** VoiceMaster channel!", ephemeral: true }); return; }
        try {
          switch (customId) {
            case "vm_lock":
              await voiceChannel.permissionOverwrites.edit(guild.roles.everyone, { Connect: false });
              await interaction.reply({ content: "🔒 Your channel is now **locked**.", ephemeral: true }); break;
            case "vm_unlock":
              await voiceChannel.permissionOverwrites.edit(guild.roles.everyone, { Connect: null });
              await interaction.reply({ content: "🔓 Your channel is now **unlocked**.", ephemeral: true }); break;
            case "vm_hide":
              await voiceChannel.permissionOverwrites.edit(guild.roles.everyone, { ViewChannel: false });
              await interaction.reply({ content: "👁️ Your channel is now **hidden**.", ephemeral: true }); break;
            case "vm_show":
              await voiceChannel.permissionOverwrites.edit(guild.roles.everyone, { ViewChannel: null });
              await interaction.reply({ content: "✅ Your channel is now **visible**.", ephemeral: true }); break;
            case "vm_rename": {
              const modal = new ModalBuilder().setCustomId("vm_rename_modal").setTitle("Rename Your Channel");
              modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(
                new TextInputBuilder().setCustomId("vm_rename_input").setLabel("New channel name").setStyle(TextInputStyle.Short).setMinLength(1).setMaxLength(100).setPlaceholder(`${member?.displayName}'s Channel`)
              ));
              await interaction.showModal(modal); break;
            }
            case "vm_limit": {
              const modal = new ModalBuilder().setCustomId("vm_limit_modal").setTitle("Set User Limit");
              modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(
                new TextInputBuilder().setCustomId("vm_limit_input").setLabel("User limit (0 = unlimited, max 99)").setStyle(TextInputStyle.Short).setMinLength(1).setMaxLength(2).setPlaceholder("0")
              ));
              await interaction.showModal(modal); break;
            }
            case "vm_kick": {
              const others = voiceChannel.members.filter((m) => m.id !== interaction.user.id);
              if (others.size === 0) { await interaction.reply({ content: "❌ No other members in your channel.", ephemeral: true }); return; }
              const options = others.map((m) => ({ label: m.displayName, value: m.id })).slice(0, 25);
              await interaction.reply({ content: "👢 Who do you want to remove?", components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(new StringSelectMenuBuilder().setCustomId("vm_kick_select").setPlaceholder("Select a member").addOptions(options))], ephemeral: true }); break;
            }
          }
        } catch (err) {
          logger.warn({ err }, "VoiceMaster button error");
          if (!interaction.replied && !interaction.deferred) await interaction.reply({ content: "❌ Failed. Check my permissions!", ephemeral: true });
        }
        return;
      }
    }

    // ── Modal submissions ──────────────────────────────────────────────────
    if (interaction.isModalSubmit() && interaction.customId.startsWith("vm_")) {
      const guild = interaction.guild;
      if (!guild) return;
      const member = await guild.members.fetch(interaction.user.id).catch(() => null);
      const voiceChannel = member?.voice.channel as VoiceChannel | null;
      if (!voiceChannel || getVoicemasterOwner(voiceChannel.id) !== interaction.user.id) {
        await interaction.reply({ content: "❌ You're not in your VoiceMaster channel.", ephemeral: true }); return;
      }
      try {
        if (interaction.customId === "vm_rename_modal") {
          const name = interaction.fields.getTextInputValue("vm_rename_input").trim();
          await voiceChannel.setName(name);
          await interaction.reply({ content: `✅ Channel renamed to **${name}**.`, ephemeral: true });
        } else if (interaction.customId === "vm_limit_modal") {
          const limit = parseInt(interaction.fields.getTextInputValue("vm_limit_input").trim(), 10);
          if (isNaN(limit) || limit < 0 || limit > 99) { await interaction.reply({ content: "❌ Invalid limit (0–99).", ephemeral: true }); return; }
          await voiceChannel.setUserLimit(limit);
          await interaction.reply({ content: `✅ User limit set to **${limit === 0 ? "unlimited" : limit}**.`, ephemeral: true });
        }
      } catch (err) {
        logger.warn({ err }, "VoiceMaster modal error");
        await interaction.reply({ content: "❌ Failed to apply change.", ephemeral: true });
      }
      return;
    }

    // ── Select menu (VoiceMaster kick) ─────────────────────────────────────
    if (interaction.isStringSelectMenu() && interaction.customId === "vm_kick_select") {
      const guild = interaction.guild;
      if (!guild) return;
      const member = await guild.members.fetch(interaction.user.id).catch(() => null);
      const voiceChannel = member?.voice.channel as VoiceChannel | null;
      if (!voiceChannel || getVoicemasterOwner(voiceChannel.id) !== interaction.user.id) {
        await interaction.update({ content: "❌ You're not in your VoiceMaster channel.", components: [] }); return;
      }
      const target = voiceChannel.members.get(interaction.values[0]);
      if (!target) { await interaction.update({ content: "❌ Member no longer in channel.", components: [] }); return; }
      try {
        await target.voice.disconnect();
        await interaction.update({ content: `✅ **${target.displayName}** was removed.`, components: [] });
      } catch (err) {
        await interaction.update({ content: "❌ Couldn't kick that member.", components: [] });
      }
      return;
    }
  },
};
