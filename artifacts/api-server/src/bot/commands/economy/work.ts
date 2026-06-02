import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
} from "discord.js";
import { Command, BotClient } from "../../types.js";
import { getEconomyUser, setEconomyUser } from "../../store.js";

const COOLDOWN_MS = 60 * 60 * 1000;
const JOBS = [
  { name: "programmer", min: 100, max: 250 },
  { name: "chef", min: 80, max: 200 },
  { name: "delivery driver", min: 60, max: 180 },
  { name: "streamer", min: 50, max: 300 },
  { name: "barista", min: 70, max: 150 },
  { name: "mechanic", min: 90, max: 220 },
];

export const command: Command = {
  data: new SlashCommandBuilder()
    .setName("work")
    .setDescription("Work to earn some coins (1h cooldown)"),
  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guildId) return;
    const eco = getEconomyUser(interaction.user.id, interaction.guildId);

    const now = Date.now();
    if (eco.lastWork) {
      const elapsed = now - new Date(eco.lastWork).getTime();
      if (elapsed < COOLDOWN_MS) {
        const remaining = COOLDOWN_MS - elapsed;
        const mins = Math.ceil(remaining / 60000);
        await interaction.reply({
          content: `You're tired! Rest for **${mins} more minute(s)** before working again.`,
          ephemeral: true,
        });
        return;
      }
    }

    const job = JOBS[Math.floor(Math.random() * JOBS.length)];
    const earned = Math.floor(Math.random() * (job.max - job.min + 1)) + job.min;

    setEconomyUser(interaction.user.id, interaction.guildId, {
      balance: eco.balance + earned,
      lastWork: new Date(),
    });

    const embed = new EmbedBuilder()
      .setColor(0x2ecc71)
      .setTitle("Work Complete!")
      .setDescription(`You worked as a **${job.name}** and earned **${earned.toLocaleString()} coins**!`)
      .addFields({ name: "New Balance", value: `💵 ${(eco.balance + earned).toLocaleString()} coins` })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
