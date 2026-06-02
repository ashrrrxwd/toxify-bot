import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
} from "discord.js";
import { Command, BotClient } from "../../types.js";
import { getEconomyUser, setEconomyUser } from "../../store.js";

const SYMBOLS = ["🍒", "🍋", "🍊", "🍇", "⭐", "💎", "7️⃣"];
const MULTIPLIERS: Record<string, number> = {
  "💎": 10,
  "7️⃣": 7,
  "⭐": 5,
  "🍒": 3,
  "🍋": 2,
  "🍊": 2,
  "🍇": 2,
};

function spin() {
  return Array.from({ length: 3 }, () => SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]);
}

export const command: Command = {
  data: new SlashCommandBuilder()
    .setName("slots")
    .setDescription("Play the slot machine")
    .addIntegerOption((opt) =>
      opt.setName("bet").setDescription("Amount to bet").setRequired(true).setMinValue(10)
    ),
  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guildId) return;
    const bet = interaction.options.getInteger("bet", true);
    const eco = getEconomyUser(interaction.user.id, interaction.guildId);

    if (bet > eco.balance) {
      await interaction.reply({ content: `Insufficient funds! Balance: **${eco.balance.toLocaleString()} coins**`, ephemeral: true });
      return;
    }

    const [a, b, c] = spin();
    let winnings = 0;
    let resultText = "";

    if (a === b && b === c) {
      const mult = MULTIPLIERS[a] ?? 2;
      winnings = bet * mult;
      resultText = `JACKPOT! All **${a}**! You won **${winnings.toLocaleString()} coins**!`;
    } else if (a === b || b === c || a === c) {
      winnings = Math.floor(bet * 1.5);
      resultText = `Two of a kind! You won **${winnings.toLocaleString()} coins**!`;
    } else {
      winnings = 0;
      resultText = `No match. You lost **${bet.toLocaleString()} coins**.`;
    }

    const newBalance = eco.balance - bet + winnings;
    setEconomyUser(interaction.user.id, interaction.guildId, { balance: newBalance });

    const embed = new EmbedBuilder()
      .setColor(winnings > bet ? 0x2ecc71 : winnings > 0 ? 0xf1c40f : 0xe74c3c)
      .setTitle("🎰 Slot Machine")
      .setDescription(`[ ${a} | ${b} | ${c} ]\n\n${resultText}`)
      .addFields({ name: "New Balance", value: `💵 ${newBalance.toLocaleString()} coins` })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
