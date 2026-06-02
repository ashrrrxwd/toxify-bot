import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  PermissionFlagsBits,
} from "discord.js";
import { Command, BotClient } from "../../types.js";
import { getGuildSettings, setGuildSettings } from "../../store.js";

export const command: Command = {
  data: new SlashCommandBuilder()
    .setName("setup")
    .setDescription("Configure bot settings for this server")
    .addSubcommand((sub) =>
      sub
        .setName("welcome")
        .setDescription("Set welcome message channel and message")
        .addChannelOption((opt) =>
          opt.setName("channel").setDescription("Welcome channel").setRequired(true)
        )
        .addStringOption((opt) =>
          opt
            .setName("message")
            .setDescription("Welcome message. Use {user} for mention, {server} for server name")
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName("goodbye")
        .setDescription("Set goodbye message channel and message")
        .addChannelOption((opt) =>
          opt.setName("channel").setDescription("Goodbye channel").setRequired(true)
        )
        .addStringOption((opt) =>
          opt
            .setName("message")
            .setDescription("Goodbye message. Use {user} for username, {server} for server name")
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName("autorole")
        .setDescription("Set a role to auto-assign on join")
        .addRoleOption((opt) =>
          opt.setName("role").setDescription("Role to assign").setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName("modlog")
        .setDescription("Set the mod log channel")
        .addChannelOption((opt) =>
          opt.setName("channel").setDescription("Mod log channel").setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub.setName("view").setDescription("View current bot configuration")
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild) as any,
  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guildId) return;
    const sub = interaction.options.getSubcommand();

    if (sub === "welcome") {
      const channel = interaction.options.getChannel("channel", true);
      const message =
        interaction.options.getString("message") ??
        "Welcome to **{server}**, {user}! Enjoy your stay.";
      setGuildSettings(interaction.guildId, {
        welcomeChannelId: channel.id,
        welcomeMessage: message,
      });
      await interaction.reply({ content: `Welcome channel set to ${channel} with message: \`${message}\`` });
    } else if (sub === "goodbye") {
      const channel = interaction.options.getChannel("channel", true);
      const message =
        interaction.options.getString("message") ??
        "**{user}** has left **{server}**. Goodbye!";
      setGuildSettings(interaction.guildId, {
        goodbyeChannelId: channel.id,
        goodbyeMessage: message,
      });
      await interaction.reply({ content: `Goodbye channel set to ${channel} with message: \`${message}\`` });
    } else if (sub === "autorole") {
      const role = interaction.options.getRole("role", true);
      setGuildSettings(interaction.guildId, { autoRoleId: role.id });
      await interaction.reply({ content: `Auto-role set to <@&${role.id}>. New members will receive this role.` });
    } else if (sub === "modlog") {
      const channel = interaction.options.getChannel("channel", true);
      setGuildSettings(interaction.guildId, { modLogChannelId: channel.id });
      await interaction.reply({ content: `Mod log channel set to ${channel}.` });
    } else if (sub === "view") {
      const settings = getGuildSettings(interaction.guildId);
      const embed = new EmbedBuilder()
        .setColor(0x3498db)
        .setTitle("Bot Configuration")
        .addFields(
          { name: "Welcome Channel", value: settings.welcomeChannelId ? `<#${settings.welcomeChannelId}>` : "Not set", inline: true },
          { name: "Goodbye Channel", value: settings.goodbyeChannelId ? `<#${settings.goodbyeChannelId}>` : "Not set", inline: true },
          { name: "Auto-Role", value: settings.autoRoleId ? `<@&${settings.autoRoleId}>` : "Not set", inline: true },
          { name: "Mod Log", value: settings.modLogChannelId ? `<#${settings.modLogChannelId}>` : "Not set", inline: true },
          { name: "Welcome Message", value: settings.welcomeMessage ?? "Default", inline: false },
          { name: "Goodbye Message", value: settings.goodbyeMessage ?? "Default", inline: false }
        )
        .setTimestamp();
      await interaction.reply({ embeds: [embed] });
    }
  },
};
