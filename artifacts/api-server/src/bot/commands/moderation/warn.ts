import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  PermissionFlagsBits,
} from "discord.js";
import { Command, BotClient } from "../../types.js";
import { addWarning, getWarnings } from "../../store.js";
import { randomUUID } from "crypto";

export const command: Command = {
  data: new SlashCommandBuilder()
    .setName("warn")
    .setDescription("Warn a member")
    .addUserOption((opt) =>
      opt.setName("user").setDescription("The user to warn").setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName("reason").setDescription("Reason for the warning").setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),
  async execute(interaction: ChatInputCommandInteraction) {
    const target = interaction.options.getUser("user", true);
    const reason = interaction.options.getString("reason", true);

    if (!interaction.guildId) {
      await interaction.reply({ content: "This command must be used in a server.", ephemeral: true });
      return;
    }

    const warning = {
      id: randomUUID(),
      userId: target.id,
      guildId: interaction.guildId,
      moderatorId: interaction.user.id,
      reason,
      createdAt: new Date(),
    };

    addWarning(warning);
    const total = getWarnings(target.id, interaction.guildId).length;

    const embed = new EmbedBuilder()
      .setColor(0xf1c40f)
      .setTitle("User Warned")
      .addFields(
        { name: "User", value: `${target.tag} (${target.id})`, inline: true },
        { name: "Moderator", value: interaction.user.tag, inline: true },
        { name: "Reason", value: reason },
        { name: "Total Warnings", value: `${total}`, inline: true },
        { name: "Warning ID", value: warning.id, inline: true }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
