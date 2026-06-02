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

// ── Meter helpers ─────────────────────────────────────────────────────────

function seedRandom(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) { hash = ((hash << 5) - hash) + seed.charCodeAt(i); hash |= 0; }
  return Math.abs(hash) / 2147483647;
}

function meter(userId: string, type: string): number {
  return Math.floor(seedRandom(userId + type + new Date().toDateString()) * 101);
}

function bar(val: number, len = 10): string {
  const f = Math.round((val / 100) * len);
  return "▓".repeat(f) + "░".repeat(len - f);
}

export async function handlePP(message: Message, args: string[]): Promise<void> {
  const target = message.mentions.users.first() ?? message.author;
  const size = meter(target.id, "pp");
  const visual = "8" + "=".repeat(Math.floor(size / 10)) + "D";
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(0xff69b4).setTitle(`🍆 ${target.displayName}'s PP`)
      .setDescription(`\`${visual}\`\n**${size} cm**`).setTimestamp()]
  });
}

export async function handleIQ(message: Message, args: string[]): Promise<void> {
  const target = message.mentions.users.first() ?? message.author;
  const iq = meter(target.id, "iq") + 50;
  const label = iq < 70 ? "🥴 Below average" : iq < 100 ? "😐 Average" : iq < 130 ? "🧠 Above average" : "🎓 Galaxy brain";
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(0x3498db).setTitle(`🧠 ${target.displayName}'s IQ`)
      .setDescription(`**${iq} IQ** — ${label}\n${bar(Math.min(iq - 50, 100))}`).setTimestamp()]
  });
}

export async function handleGay(message: Message, args: string[]): Promise<void> {
  const target = message.mentions.users.first() ?? message.author;
  const val = meter(target.id, "gay");
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(0xff69b4).setTitle(`🏳️‍🌈 ${target.displayName}'s Gay Meter`)
      .setDescription(`**${val}%** gay\n${bar(val)}`).setTimestamp()]
  });
}

export async function handleShip(message: Message, args: string[]): Promise<void> {
  const users = message.mentions.users;
  if (users.size < 2) { await reply(message, "Usage: `,ship @user1 @user2`"); return; }
  const [u1, u2] = [...users.values()];
  const val = Math.floor(seedRandom(u1.id + u2.id + "ship") * 101);
  const label = val < 20 ? "💔 Not a match" : val < 50 ? "😐 Meh" : val < 75 ? "💛 Pretty good" : val < 90 ? "❤️ Great match!" : "💖 SOULMATES!";
  const shipName = u1.displayName.slice(0, Math.ceil(u1.displayName.length / 2)) + u2.displayName.slice(Math.floor(u2.displayName.length / 2));
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(0xff69b4).setTitle("💘 Shipping")
      .setDescription(`${u1} ❤️ ${u2}\n**Ship name:** ${shipName}\n\n**${val}%** — ${label}\n${bar(val)}`).setTimestamp()]
  });
}

export async function handleRate(message: Message, args: string[]): Promise<void> {
  const thing = args.join(" ");
  if (!thing) { await reply(message, "Usage: `,rate <thing>`"); return; }
  const val = Math.floor(seedRandom(thing.toLowerCase() + new Date().toDateString()) * 101);
  const stars = "⭐".repeat(Math.ceil(val / 20));
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(0xf1c40f).setTitle(`⭐ Rating: ${thing}`)
      .setDescription(`**${val}/100**\n${stars}`).setTimestamp()]
  });
}

// ── Text transforms ────────────────────────────────────────────────────────

export async function handleMock(message: Message, args: string[]): Promise<void> {
  const text = args.join(" ");
  if (!text) { await reply(message, "Usage: `,mock <text>`"); return; }
  let out = "", upper = false;
  for (const ch of text) { out += upper ? ch.toUpperCase() : ch.toLowerCase(); if (ch.trim()) upper = !upper; }
  await reply(message, `${out}`);
}

export async function handleReverse(message: Message, args: string[]): Promise<void> {
  const text = args.join(" ");
  if (!text) { await reply(message, "Usage: `,reverse <text>`"); return; }
  await reply(message, [...text].reverse().join(""));
}

export async function handleUWU(message: Message, args: string[]): Promise<void> {
  const text = args.join(" ");
  if (!text) { await reply(message, "Usage: `,uwu <text>`"); return; }
  const out = text
    .replace(/r|l/gi, "w").replace(/na/gi, "nya").replace(/ne/gi, "nye")
    .replace(/ni/gi, "nyi").replace(/no/gi, "nyo").replace(/nu/gi, "nyu")
    .replace(/ove/gi, "uv").replace(/th/gi, "d").replace(/!/g, " uwu!");
  await reply(message, `${out} OwO`);
}

export async function handleClap(message: Message, args: string[]): Promise<void> {
  const text = args.join(" ");
  if (!text) { await reply(message, "Usage: `,clap <text>`"); return; }
  await reply(message, text.split(" ").join(" 👏 "));
}

// ── Joke / Fact / WYR / Truth / Dare ──────────────────────────────────────

const JOKES = [
  "Why don't scientists trust atoms? Because they make up everything.",
  "I told my wife she was drawing her eyebrows too high. She looked surprised.",
  "What do you call fake spaghetti? An impasta.",
  "Why did the scarecrow win an award? Because he was outstanding in his field.",
  "I'm reading a book about anti-gravity. It's impossible to put down.",
  "Did you hear about the mathematician who's afraid of negative numbers? He'll stop at nothing to avoid them.",
  "Why can't you give Elsa a balloon? Because she'll let it go.",
  "What do you call cheese that isn't yours? Nacho cheese.",
  "I would tell you a construction joke, but I'm still working on it.",
  "Why don't eggs tell jokes? They'd crack each other up.",
  "What's orange and sounds like a parrot? A carrot.",
  "I used to hate facial hair, but then it grew on me.",
  "Why did the bicycle fall over? Because it was two-tired.",
  "I asked the librarian if they had books about paranoia. She whispered: they're right behind you.",
  "What do you call a sleeping dinosaur? A dino-snore.",
];

const FACTS = [
  "Honey never spoils. Archaeologists have found 3000-year-old honey in Egyptian tombs that was still edible.",
  "A group of flamingos is called a flamboyance.",
  "Octopuses have three hearts, nine brains, and blue blood.",
  "The shortest war in history lasted 38 to 45 minutes — the Anglo-Zanzibar War of 1896.",
  "Bananas are berries, but strawberries aren't.",
  "A day on Venus is longer than a year on Venus.",
  "Cleopatra lived closer in time to the Moon landing than to the construction of the Great Pyramid.",
  "The inventor of the Pringles can was buried in one.",
  "There are more possible iterations of a game of chess than there are atoms in the known universe.",
  "Sharks are older than trees — sharks have existed for ~450 million years, trees for ~350 million.",
  "The human nose can detect over 1 trillion different scents.",
  "Scotland's national animal is the unicorn.",
  "A bolt of lightning is five times hotter than the surface of the sun.",
  "Crows can recognize and remember human faces.",
  "It rains diamonds on Neptune and Uranus.",
];

const WYR = [
  "Would you rather fight 100 duck-sized horses or 1 horse-sized duck?",
  "Would you rather lose all your money or all your memories?",
  "Would you rather be able to fly or be invisible?",
  "Would you rather never use your phone again or never watch TV again?",
  "Would you rather always be 10 minutes late or always be 20 minutes early?",
  "Would you rather have unlimited money but live in the past or be broke in the future?",
  "Would you rather be able to speak every language or play every instrument?",
  "Would you rather only eat sweet food or only eat savory food forever?",
  "Would you rather never be able to lie or never be able to keep a secret?",
  "Would you rather live without internet or without AC/heating?",
];

const TRUTHS = [
  "What's the most embarrassing thing that's ever happened to you?",
  "What's the biggest lie you've ever told?",
  "Have you ever cheated on a test or exam?",
  "What's the weirdest dream you've ever had?",
  "Who was your first crush?",
  "What's something you've never told anyone?",
  "Have you ever ghosted someone?",
  "What's the most childish thing you still do?",
  "What's the worst thing you've ever done for money?",
  "Have you ever blamed someone else for something you did?",
];

const DARES = [
  "Send a voice message saying 'I love pickles' in a funny voice.",
  "Change your Discord status to 'I eat crayons' for 10 minutes.",
  "Send a completely random emoji to the last person you texted.",
  "Do your best impression of another server member.",
  "Say the alphabet backwards.",
  "Tell everyone in this server your most embarrassing username you've ever had.",
  "Speak only in rhymes for the next 5 minutes.",
  "Send an embarrassing selfie (or describe one if you can't).",
  "Confess your most unpopular opinion.",
  "Send 'I miss you' to someone you haven't talked to in over a year.",
];

export async function handleJoke(message: Message): Promise<void> {
  const joke = JOKES[Math.floor(Math.random() * JOKES.length)];
  await reply(message, { embeds: [new EmbedBuilder().setColor(0xf1c40f).setTitle("😄 Random Joke").setDescription(joke).setTimestamp()] });
}

export async function handleFact(message: Message): Promise<void> {
  const fact = FACTS[Math.floor(Math.random() * FACTS.length)];
  await reply(message, { embeds: [new EmbedBuilder().setColor(0x3498db).setTitle("🧠 Random Fact").setDescription(fact).setTimestamp()] });
}

export async function handleWYR(message: Message): Promise<void> {
  const q = WYR[Math.floor(Math.random() * WYR.length)];
  const m = await message.reply({ embeds: [new EmbedBuilder().setColor(0x9b59b6).setTitle("🤔 Would You Rather").setDescription(q).setTimestamp()] }).catch(() => null);
  if (m) { await m.react("1️⃣").catch(() => null); await m.react("2️⃣").catch(() => null); }
}

export async function handleTruth(message: Message): Promise<void> {
  const q = TRUTHS[Math.floor(Math.random() * TRUTHS.length)];
  await reply(message, { embeds: [new EmbedBuilder().setColor(0x2ecc71).setTitle("💚 Truth").setDescription(q).setTimestamp()] });
}

export async function handleDare(message: Message): Promise<void> {
  const d = DARES[Math.floor(Math.random() * DARES.length)];
  await reply(message, { embeds: [new EmbedBuilder().setColor(0xe74c3c).setTitle("🔴 Dare").setDescription(d).setTimestamp()] });
}
