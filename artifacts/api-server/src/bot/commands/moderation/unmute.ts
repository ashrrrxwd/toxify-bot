import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  PermissionFlagsBits,
} from "discord.js";
import { Command, BotClient } from "../../types.js";

export const command: Command = {
  data: new SlashCommandBuilder()
    .setName("unmute")
    .setDescription("Remove timeout from a member")
    .addUserOption((opt) =>
      opt.setName("user").setDescription("The user to unmute").setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName("reason").setDescription("Reason")
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),
  async execute(interaction: ChatInputCommandInteraction) {
    const target = interaction.options.getUser("user", true);
    const reason = interaction.options.getString("reason") ?? "No reason provided";

    const member = await interaction.guild?.members.fetch(target.id).catch(() => null);
    if (!member) {
      await interaction.reply({ content: "User not found.", ephemeral: true });
      return;
    }

    await member.timeout(null, `${interaction.user.tag}: ${reason}`);

    const embed = new EmbedBuilder()
      .setColor(0x2ecc71)
      .setTitle("User Unmuted")
      .addFields(
        { name: "User", value: `${target.tag} (${target.id})`, inline: true },
        { name: "Moderator", value: interaction.user.tag, inline: true },
        { name: "Reason", value: reason }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
