import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
} from "discord.js";
import { Command, BotClient } from "../../types.js";
import { getEconomyUser, setEconomyUser } from "../../store.js";

const COOLDOWN_MS = 30 * 60 * 1000;

export const command: Command = {
  data: new SlashCommandBuilder()
    .setName("rob")
    .setDescription("Attempt to rob another user's wallet")
    .addUserOption((opt) =>
      opt.setName("user").setDescription("The user to rob").setRequired(true)
    ),
  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guildId) return;
    const target = interaction.options.getUser("user", true);

    if (target.id === interaction.user.id) {
      await interaction.reply({ content: "You can't rob yourself!", ephemeral: true });
      return;
    }
    if (target.bot) {
      await interaction.reply({ content: "You can't rob a bot!", ephemeral: true });
      return;
    }

    const robber = getEconomyUser(interaction.user.id, interaction.guildId);
    const victim = getEconomyUser(target.id, interaction.guildId);

    const now = Date.now();
    if (robber.lastRob) {
      const elapsed = now - new Date(robber.lastRob).getTime();
      if (elapsed < COOLDOWN_MS) {
        const mins = Math.ceil((COOLDOWN_MS - elapsed) / 60000);
        await interaction.reply({ content: `Lay low for **${mins} more minute(s)** before robbing again.`, ephemeral: true });
        return;
      }
    }

    if (victim.balance < 50) {
      await interaction.reply({ content: `${target.username} is too broke to rob!`, ephemeral: true });
      return;
    }

    setEconomyUser(interaction.user.id, interaction.guildId, { lastRob: new Date() });

    const success = Math.random() < 0.45;

    if (success) {
      const stolen = Math.floor(victim.balance * (Math.random() * 0.4 + 0.1));
      setEconomyUser(target.id, interaction.guildId, { balance: victim.balance - stolen });
      setEconomyUser(interaction.user.id, interaction.guildId, { balance: robber.balance + stolen });

      const embed = new EmbedBuilder()
        .setColor(0xe74c3c)
        .setTitle("Robbery Successful!")
        .setDescription(`You stole **${stolen.toLocaleString()} coins** from ${target.username}!`)
        .setTimestamp();
      await interaction.reply({ embeds: [embed] });
    } else {
      const fine = Math.floor(robber.balance * (Math.random() * 0.2 + 0.05));
      const actualFine = Math.min(fine, robber.balance);
      setEconomyUser(interaction.user.id, interaction.guildId, { balance: robber.balance - actualFine });

      const embed = new EmbedBuilder()
        .setColor(0x95a5a6)
        .setTitle("Robbery Failed!")
        .setDescription(`You got caught! You paid a fine of **${actualFine.toLocaleString()} coins**.`)
        .setTimestamp();
      await interaction.reply({ embeds: [embed] });
    }
  },
};
