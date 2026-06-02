import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
} from "discord.js";
import { Command, BotClient } from "../../types.js";
import { getEconomyUser, setEconomyUser } from "../../store.js";

export const command: Command = {
  data: new SlashCommandBuilder()
    .setName("coinflip")
    .setDescription("Flip a coin and bet coins")
    .addStringOption((opt) =>
      opt
        .setName("choice")
        .setDescription("Heads or tails?")
        .setRequired(true)
        .addChoices({ name: "Heads", value: "heads" }, { name: "Tails", value: "tails" })
    )
    .addIntegerOption((opt) =>
      opt.setName("bet").setDescription("Amount to bet").setMinValue(1)
    ),
  async execute(interaction: ChatInputCommandInteraction) {
    const choice = interaction.options.getString("choice", true);
    const bet = interaction.options.getInteger("bet");
    const result = Math.random() < 0.5 ? "heads" : "tails";
    const won = choice === result;

    let moneyLine = "";
    if (bet && interaction.guildId) {
      const eco = getEconomyUser(interaction.user.id, interaction.guildId);
      if (bet > eco.balance) {
        await interaction.reply({ content: `You don't have enough coins! Balance: **${eco.balance.toLocaleString()}**`, ephemeral: true });
        return;
      }
      const newBalance = won ? eco.balance + bet : eco.balance - bet;
      setEconomyUser(interaction.user.id, interaction.guildId, { balance: newBalance });
      moneyLine = won
        ? `\nYou won **+${bet.toLocaleString()} coins**! New balance: **${newBalance.toLocaleString()}**`
        : `\nYou lost **-${bet.toLocaleString()} coins**. New balance: **${newBalance.toLocaleString()}**`;
    }

    const embed = new EmbedBuilder()
      .setColor(won ? 0x2ecc71 : 0xe74c3c)
      .setTitle(`${result === "heads" ? "🪙" : "🔄"} ${result.toUpperCase()}`)
      .setDescription(`You chose **${choice}** — you **${won ? "won" : "lost"}**!${moneyLine}`)
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
