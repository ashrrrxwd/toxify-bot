import {
  Events,
  Interaction,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  VoiceChannel,
  PermissionFlagsBits,
} from "discord.js";
import { execute as executeCommands } from "../commands/slash/commands.js";
import { getVoicemasterOwner } from "../store.js";
import { logger } from "../../lib/logger.js";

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

    // ── VoiceMaster buttons ────────────────────────────────────────────────
    if (interaction.isButton() && interaction.customId.startsWith("vm_")) {
      const guild = interaction.guild;
      if (!guild) return;

      const member = await guild.members.fetch(interaction.user.id).catch(() => null);
      const voiceChannel = member?.voice.channel as VoiceChannel | null;

      if (!voiceChannel) {
        await interaction.reply({ content: "❌ You're not in a voice channel!", ephemeral: true });
        return;
      }

      const ownerId = getVoicemasterOwner(voiceChannel.id);
      if (ownerId !== interaction.user.id) {
        await interaction.reply({ content: "❌ You can only control **your own** VoiceMaster channel!", ephemeral: true });
        return;
      }

      try {
        switch (interaction.customId) {
          case "vm_lock":
            await voiceChannel.permissionOverwrites.edit(guild.roles.everyone, { Connect: false });
            await interaction.reply({ content: "🔒 Your channel is now **locked**. No one new can join.", ephemeral: true });
            break;

          case "vm_unlock":
            await voiceChannel.permissionOverwrites.edit(guild.roles.everyone, { Connect: null });
            await interaction.reply({ content: "🔓 Your channel is now **unlocked**.", ephemeral: true });
            break;

          case "vm_hide":
            await voiceChannel.permissionOverwrites.edit(guild.roles.everyone, { ViewChannel: false });
            await interaction.reply({ content: "👁️ Your channel is now **hidden** from the list.", ephemeral: true });
            break;

          case "vm_show":
            await voiceChannel.permissionOverwrites.edit(guild.roles.everyone, { ViewChannel: null });
            await interaction.reply({ content: "✅ Your channel is now **visible**.", ephemeral: true });
            break;

          case "vm_rename": {
            const modal = new ModalBuilder()
              .setCustomId("vm_rename_modal")
              .setTitle("Rename Your Channel");
            const input = new TextInputBuilder()
              .setCustomId("vm_rename_input")
              .setLabel("New channel name")
              .setStyle(TextInputStyle.Short)
              .setMinLength(1)
              .setMaxLength(100)
              .setPlaceholder(`${member?.displayName}'s Channel`);
            modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input));
            await interaction.showModal(modal);
            break;
          }

          case "vm_limit": {
            const modal = new ModalBuilder()
              .setCustomId("vm_limit_modal")
              .setTitle("Set User Limit");
            const input = new TextInputBuilder()
              .setCustomId("vm_limit_input")
              .setLabel("User limit (0 = unlimited, max 99)")
              .setStyle(TextInputStyle.Short)
              .setMinLength(1)
              .setMaxLength(2)
              .setPlaceholder("0");
            modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input));
            await interaction.showModal(modal);
            break;
          }

          case "vm_kick": {
            const others = voiceChannel.members.filter((m) => m.id !== interaction.user.id);
            if (others.size === 0) {
              await interaction.reply({ content: "❌ No other members are in your channel.", ephemeral: true });
              return;
            }
            const options = others.map((m) => ({ label: m.displayName, value: m.id })).slice(0, 25);
            const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
              new StringSelectMenuBuilder()
                .setCustomId("vm_kick_select")
                .setPlaceholder("Select a member to remove")
                .addOptions(options)
            );
            await interaction.reply({ content: "👢 Who do you want to remove from your channel?", components: [row], ephemeral: true });
            break;
          }
        }
      } catch (err) {
        logger.warn({ err }, "VoiceMaster button error");
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: "❌ Failed to apply that action. Check my permissions!", ephemeral: true });
        }
      }
      return;
    }

    // ── VoiceMaster modal submissions ─────────────────────────────────────
    if (interaction.isModalSubmit() && interaction.customId.startsWith("vm_")) {
      const guild = interaction.guild;
      if (!guild) return;

      const member = await guild.members.fetch(interaction.user.id).catch(() => null);
      const voiceChannel = member?.voice.channel as VoiceChannel | null;

      if (!voiceChannel || getVoicemasterOwner(voiceChannel.id) !== interaction.user.id) {
        await interaction.reply({ content: "❌ You're not in your VoiceMaster channel.", ephemeral: true });
        return;
      }

      try {
        if (interaction.customId === "vm_rename_modal") {
          const name = interaction.fields.getTextInputValue("vm_rename_input").trim();
          await voiceChannel.setName(name);
          await interaction.reply({ content: `✅ Channel renamed to **${name}**.`, ephemeral: true });

        } else if (interaction.customId === "vm_limit_modal") {
          const limitStr = interaction.fields.getTextInputValue("vm_limit_input").trim();
          const limit = parseInt(limitStr, 10);
          if (isNaN(limit) || limit < 0 || limit > 99) {
            await interaction.reply({ content: "❌ Invalid limit. Enter a number between 0 and 99.", ephemeral: true });
            return;
          }
          await voiceChannel.setUserLimit(limit);
          await interaction.reply({ content: `✅ User limit set to **${limit === 0 ? "unlimited" : limit}**.`, ephemeral: true });
        }
      } catch (err) {
        logger.warn({ err }, "VoiceMaster modal error");
        await interaction.reply({ content: "❌ Failed to apply that change.", ephemeral: true });
      }
      return;
    }

    // ── VoiceMaster kick select menu ───────────────────────────────────────
    if (interaction.isStringSelectMenu() && interaction.customId === "vm_kick_select") {
      const guild = interaction.guild;
      if (!guild) return;

      const member = await guild.members.fetch(interaction.user.id).catch(() => null);
      const voiceChannel = member?.voice.channel as VoiceChannel | null;

      if (!voiceChannel || getVoicemasterOwner(voiceChannel.id) !== interaction.user.id) {
        await interaction.update({ content: "❌ You're not in your VoiceMaster channel.", components: [] });
        return;
      }

      const targetId = interaction.values[0];
      const target = voiceChannel.members.get(targetId);
      if (!target) {
        await interaction.update({ content: "❌ That member is no longer in the channel.", components: [] });
        return;
      }

      try {
        await target.voice.disconnect();
        await interaction.update({ content: `✅ **${target.displayName}** was removed from your channel.`, components: [] });
      } catch (err) {
        logger.warn({ err }, "VoiceMaster kick error");
        await interaction.update({ content: "❌ Couldn't kick that member. Check my permissions.", components: [] });
      }
      return;
    }
  },
};
