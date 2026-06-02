import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
} from "discord.js";
import { Command, BotClient } from "../../types.js";
import { getTopUsers } from "../../store.js";

export const command: Command = {
  data: new SlashCommandBuilder()
    .setName("leaderboard")
    .setDescription("View the richest members in this server"),
  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guildId) return;

    const top = getTopUsers(interaction.guildId, 10);

    const medals = ["1.", "2.", "3."];
    const lines = top.map((u, i) => {
      const medal = medals[i] ?? `**${i + 1}.**`;
      return `${medal} <@${u.userId}> — **${(u.balance + u.bank).toLocaleString()} coins**`;
    });

    const embed = new EmbedBuilder()
      .setColor(0xf1c40f)
      .setTitle("Economy Leaderboard")
      .setDescription(lines.length > 0 ? lines.join("\n") : "No users yet.")
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
