import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  PermissionFlagsBits,
  ChannelType,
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
          opt.setName("message").setDescription("Welcome message. Use {user}, {server}, {username}")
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
          opt.setName("message").setDescription("Goodbye message. Use {user}, {server}, {username}")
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
      sub
        .setName("vanity")
        .setDescription("Reward users who put your vanity invite in their status with a role")
        .addStringOption((opt) =>
          opt.setName("url").setDescription("Your vanity invite code (e.g. discord.gg/yourserver)").setRequired(true)
        )
        .addRoleOption((opt) =>
          opt.setName("role").setDescription("Role to give to users with the vanity in their status").setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName("voicemaster")
        .setDescription("Set up a Join-to-Create voice channel")
        .addChannelOption((opt) =>
          opt
            .setName("channel")
            .setDescription("The voice channel users join to create their own channel")
            .setRequired(true)
        )
        .addChannelOption((opt) =>
          opt
            .setName("category")
            .setDescription("Category to create new channels in (defaults to same as join channel)")
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName("prefix")
        .setDescription("Set the prefix for text commands")
        .addStringOption((opt) =>
          opt.setName("prefix").setDescription("The prefix (e.g. , or ! or .)").setRequired(true).setMaxLength(3)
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
      const message = interaction.options.getString("message") ?? "Welcome to **{server}**, {user}! Enjoy your stay.";
      setGuildSettings(interaction.guildId, { welcomeChannelId: channel.id, welcomeMessage: message });
      await interaction.reply({ content: `Welcome channel set to ${channel} with message: \`${message}\`` });

    } else if (sub === "goodbye") {
      const channel = interaction.options.getChannel("channel", true);
      const message = interaction.options.getString("message") ?? "**{user}** has left **{server}**. Goodbye!";
      setGuildSettings(interaction.guildId, { goodbyeChannelId: channel.id, goodbyeMessage: message });
      await interaction.reply({ content: `Goodbye channel set to ${channel} with message: \`${message}\`` });

    } else if (sub === "autorole") {
      const role = interaction.options.getRole("role", true);
      setGuildSettings(interaction.guildId, { autoRoleId: role.id });
      await interaction.reply({ content: `Auto-role set to <@&${role.id}>. New members will receive this role.` });

    } else if (sub === "modlog") {
      const channel = interaction.options.getChannel("channel", true);
      setGuildSettings(interaction.guildId, { modLogChannelId: channel.id });
      await interaction.reply({ content: `Mod log channel set to ${channel}.` });

    } else if (sub === "vanity") {
      const url = interaction.options.getString("url", true);
      const role = interaction.options.getRole("role", true);
      const clean = url.replace(/https?:\/\/discord\.gg\//i, "").replace(/\//g, "").toLowerCase();
      setGuildSettings(interaction.guildId, { vanityUrl: clean, vanityRoleId: role.id });
      await interaction.reply({
        content: `Vanity role configured!\nUsers with \`discord.gg/${clean}\` in their status will receive <@&${role.id}>.`,
      });

    } else if (sub === "voicemaster") {
      const channel = interaction.options.getChannel("channel", true);
      const category = interaction.options.getChannel("category");
      setGuildSettings(interaction.guildId, {
        voicemasterChannelId: channel.id,
        voicemasterCategoryId: category?.id,
      });
      await interaction.reply({
        content: `VoiceMaster set up! Users who join **${channel.name}** will get their own voice channel.`,
      });

    } else if (sub === "prefix") {
      const prefix = interaction.options.getString("prefix", true);
      setGuildSettings(interaction.guildId, { prefix });
      await interaction.reply({ content: `Prefix set to \`${prefix}\`. Use \`${prefix}help\` to see text commands.` });

    } else if (sub === "view") {
      const s = getGuildSettings(interaction.guildId);
      const embed = new EmbedBuilder()
        .setColor(0x3498db)
        .setTitle("Bot Configuration")
        .addFields(
          { name: "Prefix", value: `\`${s.prefix}\``, inline: true },
          { name: "Welcome Channel", value: s.welcomeChannelId ? `<#${s.welcomeChannelId}>` : "Not set", inline: true },
          { name: "Goodbye Channel", value: s.goodbyeChannelId ? `<#${s.goodbyeChannelId}>` : "Not set", inline: true },
          { name: "Auto-Role", value: s.autoRoleId ? `<@&${s.autoRoleId}>` : "Not set", inline: true },
          { name: "Mod Log", value: s.modLogChannelId ? `<#${s.modLogChannelId}>` : "Not set", inline: true },
          { name: "Vanity URL", value: s.vanityUrl ? `discord.gg/${s.vanityUrl}` : "Not set", inline: true },
          { name: "Vanity Role", value: s.vanityRoleId ? `<@&${s.vanityRoleId}>` : "Not set", inline: true },
          { name: "VoiceMaster Channel", value: s.voicemasterChannelId ? `<#${s.voicemasterChannelId}>` : "Not set", inline: true },
          { name: "Welcome Message", value: s.welcomeMessage ?? "Default" },
          { name: "Goodbye Message", value: s.goodbyeMessage ?? "Default" }
        )
        .setTimestamp();
      await interaction.reply({ embeds: [embed] });
    }
  },
};
