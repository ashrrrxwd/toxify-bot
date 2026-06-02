import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
} from "discord.js";
import { Command, BotClient } from "../../types.js";
import { getEconomyUser, setEconomyUser } from "../../store.js";

export const command: Command = {
  data: new SlashCommandBuilder()
    .setName("deposit")
    .setDescription("Deposit coins into your bank")
    .addStringOption((opt) =>
      opt.setName("amount").setDescription("Amount to deposit or 'all'").setRequired(true)
    ),
  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guildId) return;
    const eco = getEconomyUser(interaction.user.id, interaction.guildId);
    const raw = interaction.options.getString("amount", true);

    let amount: number;
    if (raw.toLowerCase() === "all") {
      amount = eco.balance;
    } else {
      amount = parseInt(raw);
    }

    if (isNaN(amount) || amount <= 0) {
      await interaction.reply({ content: "Enter a valid positive amount.", ephemeral: true });
      return;
    }
    if (amount > eco.balance) {
      await interaction.reply({ content: `You only have **${eco.balance.toLocaleString()} coins** in your wallet.`, ephemeral: true });
      return;
    }

    setEconomyUser(interaction.user.id, interaction.guildId, {
      balance: eco.balance - amount,
      bank: eco.bank + amount,
    });

    const embed = new EmbedBuilder()
      .setColor(0x3498db)
      .setTitle("Deposit Successful")
      .addFields(
        { name: "Deposited", value: `💵 ${amount.toLocaleString()} coins`, inline: true },
        { name: "Wallet", value: `💵 ${(eco.balance - amount).toLocaleString()} coins`, inline: true },
        { name: "Bank", value: `🏦 ${(eco.bank + amount).toLocaleString()} coins`, inline: true }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
