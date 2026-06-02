import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
} from "discord.js";
import { Command, BotClient } from "../../types.js";

const CHOICES = ["rock", "paper", "scissors"] as const;
type Choice = typeof CHOICES[number];

const EMOJI: Record<Choice, string> = { rock: "🪨", paper: "📄", scissors: "✂️" };

function getResult(user: Choice, bot: Choice): "win" | "lose" | "draw" {
  if (user === bot) return "draw";
  if (
    (user === "rock" && bot === "scissors") ||
    (user === "paper" && bot === "rock") ||
    (user === "scissors" && bot === "paper")
  ) return "win";
  return "lose";
}

export const command: Command = {
  data: new SlashCommandBuilder()
    .setName("rps")
    .setDescription("Play rock, paper, scissors against the bot")
    .addStringOption((opt) =>
      opt
        .setName("choice")
        .setDescription("Your choice")
        .setRequired(true)
        .addChoices(
          { name: "Rock 🪨", value: "rock" },
          { name: "Paper 📄", value: "paper" },
          { name: "Scissors ✂️", value: "scissors" }
        )
    ),
  async execute(interaction: ChatInputCommandInteraction) {
    const userChoice = interaction.options.getString("choice", true) as Choice;
    const botChoice = CHOICES[Math.floor(Math.random() * CHOICES.length)];
    const result = getResult(userChoice, botChoice);

    const color = result === "win" ? 0x2ecc71 : result === "lose" ? 0xe74c3c : 0xf1c40f;
    const resultText = result === "win" ? "You win! 🎉" : result === "lose" ? "You lose! 😔" : "It's a draw! 🤝";

    const embed = new EmbedBuilder()
      .setColor(color)
      .setTitle("Rock Paper Scissors")
      .addFields(
        { name: "Your Choice", value: `${EMOJI[userChoice]} ${userChoice}`, inline: true },
        { name: "Bot's Choice", value: `${EMOJI[botChoice]} ${botChoice}`, inline: true },
        { name: "Result", value: resultText }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
