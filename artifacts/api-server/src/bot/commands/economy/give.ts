import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
} from "discord.js";
import { Command, BotClient } from "../../types.js";
import { getEconomyUser, setEconomyUser } from "../../store.js";

export const command: Command = {
  data: new SlashCommandBuilder()
    .setName("give")
    .setDescription("Give coins to another user")
    .addUserOption((opt) =>
      opt.setName("user").setDescription("The user to give coins to").setRequired(true)
    )
    .addIntegerOption((opt) =>
      opt.setName("amount").setDescription("Amount to give").setRequired(true).setMinValue(1)
    ),
  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guildId) return;
    const target = interaction.options.getUser("user", true);
    const amount = interaction.options.getInteger("amount", true);

    if (target.id === interaction.user.id) {
      await interaction.reply({ content: "You can't give coins to yourself!", ephemeral: true });
      return;
    }
    if (target.bot) {
      await interaction.reply({ content: "You can't give coins to a bot!", ephemeral: true });
      return;
    }

    const sender = getEconomyUser(interaction.user.id, interaction.guildId);
    if (amount > sender.balance) {
      await interaction.reply({ content: `You only have **${sender.balance.toLocaleString()} coins** in your wallet.`, ephemeral: true });
      return;
    }

    const receiver = getEconomyUser(target.id, interaction.guildId);
    setEconomyUser(interaction.user.id, interaction.guildId, { balance: sender.balance - amount });
    setEconomyUser(target.id, interaction.guildId, { balance: receiver.balance + amount });

    const embed = new EmbedBuilder()
      .setColor(0x2ecc71)
      .setTitle("Coins Transferred")
      .setDescription(`${interaction.user.username} gave **${amount.toLocaleString()} coins** to ${target.username}!`)
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
