import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
} from "discord.js";
import { Command, BotClient } from "../../types.js";

export const command: Command = {
  data: new SlashCommandBuilder()
    .setName("avatar")
    .setDescription("Get a user's avatar")
    .addUserOption((opt) =>
      opt.setName("user").setDescription("User to get avatar for (defaults to yourself)")
    ),
  async execute(interaction: ChatInputCommandInteraction) {
    const target = interaction.options.getUser("user") ?? interaction.user;
    const avatarUrl = target.displayAvatarURL({ size: 1024 });

    const embed = new EmbedBuilder()
      .setColor(0x3498db)
      .setTitle(`${target.username}'s Avatar`)
      .setImage(avatarUrl)
      .addFields(
        { name: "PNG", value: `[Link](${target.displayAvatarURL({ size: 1024, extension: "png" })})`, inline: true },
        { name: "JPG", value: `[Link](${target.displayAvatarURL({ size: 1024, extension: "jpg" })})`, inline: true },
        { name: "WEBP", value: `[Link](${target.displayAvatarURL({ size: 1024, extension: "webp" })})`, inline: true }
      );

    await interaction.reply({ embeds: [embed] });
  },
};
