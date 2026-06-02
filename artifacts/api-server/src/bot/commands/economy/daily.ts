import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
} from "discord.js";
import { Command, BotClient } from "../../types.js";
import { getEconomyUser, setEconomyUser } from "../../store.js";

const DAILY_AMOUNT = 500;
const COOLDOWN_MS = 24 * 60 * 60 * 1000;

export const command: Command = {
  data: new SlashCommandBuilder()
    .setName("daily")
    .setDescription("Claim your daily coins"),
  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guildId) return;
    const eco = getEconomyUser(interaction.user.id, interaction.guildId);

    const now = Date.now();
    if (eco.lastDaily) {
      const elapsed = now - new Date(eco.lastDaily).getTime();
      if (elapsed < COOLDOWN_MS) {
        const remaining = COOLDOWN_MS - elapsed;
        const hrs = Math.floor(remaining / 3600000);
        const mins = Math.floor((remaining % 3600000) / 60000);
        await interaction.reply({
          content: `You already claimed your daily! Come back in **${hrs}h ${mins}m**.`,
          ephemeral: true,
        });
        return;
      }
    }

    setEconomyUser(interaction.user.id, interaction.guildId, {
      balance: eco.balance + DAILY_AMOUNT,
      lastDaily: new Date(),
    });

    const embed = new EmbedBuilder()
      .setColor(0xf1c40f)
      .setTitle("Daily Reward Claimed!")
      .setDescription(`You received **${DAILY_AMOUNT.toLocaleString()} coins**!`)
      .addFields({ name: "New Balance", value: `💵 ${(eco.balance + DAILY_AMOUNT).toLocaleString()} coins` })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
