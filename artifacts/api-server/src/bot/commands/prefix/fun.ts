import { Message, EmbedBuilder } from "discord.js";
import { getEconomyUser, setEconomyUser } from "../../store.js";

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

const SYMBOLS = ["🍒", "🍋", "🍊", "🍇", "⭐", "💎", "7️⃣"];
const MULTIPLIERS: Record<string, number> = { "💎": 10, "7️⃣": 7, "⭐": 5, "🍒": 3, "🍋": 2, "🍊": 2, "🍇": 2 };

const EIGHTBALL = [
  { text: "It is certain.", pos: true }, { text: "It is decidedly so.", pos: true },
  { text: "Without a doubt.", pos: true }, { text: "Yes, definitely.", pos: true },
  { text: "You may rely on it.", pos: true }, { text: "As I see it, yes.", pos: true },
  { text: "Most likely.", pos: true }, { text: "Outlook good.", pos: true },
  { text: "Reply hazy, try again.", pos: null }, { text: "Ask again later.", pos: null },
  { text: "Better not tell you now.", pos: null }, { text: "Cannot predict now.", pos: null },
  { text: "Don't count on it.", pos: false }, { text: "My reply is no.", pos: false },
  { text: "My sources say no.", pos: false }, { text: "Outlook not so good.", pos: false },
  { text: "Very doubtful.", pos: false }, { text: "Absolutely not.", pos: false },
];

export async function handleCoinflip(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const choice = args[0]?.toLowerCase();
  const bet = parseInt(args[1]);

  if (!choice || !["heads", "tails", "h", "t"].includes(choice)) {
    await reply(message, "Usage: `,coinflip <heads|tails> [bet]`"); return;
  }

  const pick = choice === "h" ? "heads" : choice === "t" ? "tails" : choice;
  const result = Math.random() < 0.5 ? "heads" : "tails";
  const won = pick === result;

  let moneyLine = "";
  if (!isNaN(bet) && bet > 0) {
    const eco = getEconomyUser(message.author.id, message.guildId);
    if (bet > eco.balance) { await reply(message, `❌ Insufficient coins. Balance: **${eco.balance.toLocaleString()}**`); return; }
    const newBal = won ? eco.balance + bet : eco.balance - bet;
    setEconomyUser(message.author.id, message.guildId, { balance: newBal });
    moneyLine = won ? `\n**+${bet.toLocaleString()} coins** → ${newBal.toLocaleString()}` : `\n**-${bet.toLocaleString()} coins** → ${newBal.toLocaleString()}`;
  }

  const embed = new EmbedBuilder().setColor(won ? 0x2ecc71 : 0xe74c3c)
    .setTitle(`${result === "heads" ? "🪙" : "🔄"} ${result.toUpperCase()}`)
    .setDescription(`You chose **${pick}** — you **${won ? "won" : "lost"}**!${moneyLine}`).setTimestamp();
  await reply(message, { embeds: [embed] });
}

export async function handleSlots(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const bet = parseInt(args[0]);
  if (isNaN(bet) || bet < 10) { await reply(message, "Usage: `,slots <bet>` (min 10)"); return; }
  const eco = getEconomyUser(message.author.id, message.guildId);
  if (bet > eco.balance) { await reply(message, `❌ Insufficient coins. Balance: **${eco.balance.toLocaleString()}**`); return; }

  const [a, b, c] = [0, 1, 2].map(() => SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]);
  let winnings = 0;
  let resultText = "";

  if (a === b && b === c) {
    winnings = bet * (MULTIPLIERS[a] ?? 2);
    resultText = `🎊 **JACKPOT!** All **${a}**! Won **+${winnings.toLocaleString()}**!`;
  } else if (a === b || b === c || a === c) {
    winnings = Math.floor(bet * 1.5);
    resultText = `✨ Two of a kind! Won **+${winnings.toLocaleString()}**!`;
  } else {
    resultText = `Lost **-${bet.toLocaleString()}**.`;
  }

  const newBal = eco.balance - bet + winnings;
  setEconomyUser(message.author.id, message.guildId, { balance: newBal });

  const embed = new EmbedBuilder().setColor(winnings > bet ? 0x2ecc71 : winnings > 0 ? 0xf1c40f : 0xe74c3c)
    .setTitle("🎰 Slot Machine")
    .setDescription(`**[ ${a} | ${b} | ${c} ]**\n\n${resultText}\nBalance: **${newBal.toLocaleString()}**`).setTimestamp();
  await reply(message, { embeds: [embed] });
}

export async function handle8ball(message: Message, args: string[]): Promise<void> {
  const question = args.join(" ");
  if (!question) { await reply(message, "Usage: `,8ball <question>`"); return; }
  const r = EIGHTBALL[Math.floor(Math.random() * EIGHTBALL.length)];
  const color = r.pos === true ? 0x2ecc71 : r.pos === false ? 0xe74c3c : 0xf1c40f;
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(color).setTitle("🎱 Magic 8-Ball")
      .addFields({ name: "Question", value: question }, { name: "Answer", value: r.text }).setTimestamp()]
  });
}

export async function handleRPS(message: Message, args: string[]): Promise<void> {
  type Choice = "rock" | "paper" | "scissors";
  const EMOJI: Record<Choice, string> = { rock: "🪨", paper: "📄", scissors: "✂️" };
  const choices: Choice[] = ["rock", "paper", "scissors"];
  const userRaw = args[0]?.toLowerCase();
  const aliases: Record<string, Choice> = { r: "rock", p: "paper", s: "scissors", rock: "rock", paper: "paper", scissors: "scissors" };
  const userChoice = aliases[userRaw];
  if (!userChoice) { await reply(message, "Usage: `,rps <rock|paper|scissors>`"); return; }
  const botChoice = choices[Math.floor(Math.random() * 3)];
  const getResult = (u: Choice, b: Choice) => u === b ? "draw" : ((u === "rock" && b === "scissors") || (u === "paper" && b === "rock") || (u === "scissors" && b === "paper")) ? "win" : "lose";
  const result = getResult(userChoice, botChoice);
  const color = result === "win" ? 0x2ecc71 : result === "lose" ? 0xe74c3c : 0xf1c40f;
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(color).setTitle("Rock Paper Scissors")
      .addFields(
        { name: "Your Choice", value: `${EMOJI[userChoice]} ${userChoice}`, inline: true },
        { name: "Bot's Choice", value: `${EMOJI[botChoice]} ${botChoice}`, inline: true },
        { name: "Result", value: result === "win" ? "You win! 🎉" : result === "lose" ? "You lose! 😔" : "Draw! 🤝" }
      ).setTimestamp()]
  });
}
