import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
} from "discord.js";
import { Command, BotClient } from "../../types.js";
import { getEconomyUser } from "../../store.js";

export const command: Command = {
  data: new SlashCommandBuilder()
    .setName("balance")
    .setDescription("Check your or another user's balance")
    .addUserOption((opt) =>
      opt.setName("user").setDescription("User to check (defaults to yourself)")
    ),
  async execute(interaction: ChatInputCommandInteraction) {
    const target = interaction.options.getUser("user") ?? interaction.user;
    if (!interaction.guildId) return;

    const eco = getEconomyUser(target.id, interaction.guildId);

    const embed = new EmbedBuilder()
      .setColor(0xf1c40f)
      .setTitle(`${target.username}'s Balance`)
      .setThumbnail(target.displayAvatarURL())
      .addFields(
        { name: "Wallet", value: `💵 ${eco.balance.toLocaleString()} coins`, inline: true },
        { name: "Bank", value: `🏦 ${eco.bank.toLocaleString()} coins`, inline: true },
        { name: "Net Worth", value: `💰 ${(eco.balance + eco.bank).toLocaleString()} coins`, inline: true }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
