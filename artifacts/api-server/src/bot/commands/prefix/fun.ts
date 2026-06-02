import { Message, EmbedBuilder } from "discord.js";
import { getEconomyUser, setEconomyUser } from "../../store.js";

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

const C = { main: 0x2b2d31, green: 0x27ae60, red: 0xc0392b, yellow: 0xf0b132, purple: 0x6c5ce7, blue: 0x3b82f6 };

const SYMBOLS = ["🍒","🍋","🍊","🍇","⭐","💎","7️⃣"];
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
  if (!choice || !["heads","tails","h","t"].includes(choice)) {
    await reply(message, "usage: `,coinflip <heads|tails> [bet]`"); return;
  }
  const pick = choice === "h" ? "heads" : choice === "t" ? "tails" : choice;
  const result = Math.random() < 0.5 ? "heads" : "tails";
  const won = pick === result;

  let moneyLine = "";
  if (!isNaN(bet) && bet > 0) {
    const eco = getEconomyUser(message.author.id, message.guildId);
    if (bet > eco.balance) { await reply(message, `insufficient funds — balance: **${eco.balance.toLocaleString()}**`); return; }
    const newBal = won ? eco.balance + bet : eco.balance - bet;
    setEconomyUser(message.author.id, message.guildId, { balance: newBal });
    moneyLine = `  •  ${won ? "+" : "-"}**${bet.toLocaleString()} coins** → ${newBal.toLocaleString()}`;
  }

  await reply(message, {
    embeds: [new EmbedBuilder().setColor(won ? C.green : C.red)
      .setDescription(`**${result}** — you picked ${pick}, you **${won ? "win" : "lose"}**${moneyLine}`)
      .setFooter({ text: "coinflip" }).setTimestamp()]
  });
}

export async function handleSlots(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const bet = parseInt(args[0]);
  if (isNaN(bet) || bet < 10) { await reply(message, "usage: `,slots <bet>` (min 10)"); return; }
  const eco = getEconomyUser(message.author.id, message.guildId);
  if (bet > eco.balance) { await reply(message, `insufficient funds — balance: **${eco.balance.toLocaleString()}**`); return; }

  const [a, b, c] = [0,1,2].map(() => SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]);
  let winnings = 0, resultText = "";

  if (a === b && b === c) {
    winnings = bet * (MULTIPLIERS[a] ?? 2);
    resultText = `jackpot — all **${a}** — **+${winnings.toLocaleString()} coins**`;
  } else if (a === b || b === c || a === c) {
    winnings = Math.floor(bet * 1.5);
    resultText = `two of a kind — **+${winnings.toLocaleString()} coins**`;
  } else {
    resultText = `no match — **-${bet.toLocaleString()} coins**`;
  }

  const newBal = eco.balance - bet + winnings;
  setEconomyUser(message.author.id, message.guildId, { balance: newBal });

  await reply(message, {
    embeds: [new EmbedBuilder().setColor(winnings > bet ? C.green : winnings > 0 ? C.yellow : C.red)
      .setTitle("slot machine")
      .setDescription(`${a}  ${b}  ${c}\n\n${resultText}  •  balance: **${newBal.toLocaleString()}**`)
      .setTimestamp()]
  });
}

export async function handle8ball(message: Message, args: string[]): Promise<void> {
  const question = args.join(" ");
  if (!question) { await reply(message, "usage: `,8ball <question>`"); return; }
  const r = EIGHTBALL[Math.floor(Math.random() * EIGHTBALL.length)];
  const color = r.pos === true ? C.green : r.pos === false ? C.red : C.yellow;
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(color)
      .setDescription(`> ${question}\n\n**${r.text}**`)
      .setFooter({ text: "8ball" }).setTimestamp()]
  });
}

export async function handleRPS(message: Message, args: string[]): Promise<void> {
  type Choice = "rock" | "paper" | "scissors";
  const choices: Choice[] = ["rock","paper","scissors"];
  const userRaw = args[0]?.toLowerCase();
  const aliases: Record<string, Choice> = { r: "rock", p: "paper", s: "scissors", rock: "rock", paper: "paper", scissors: "scissors" };
  const userChoice = aliases[userRaw];
  if (!userChoice) { await reply(message, "usage: `,rps <rock|paper|scissors>`"); return; }
  const botChoice = choices[Math.floor(Math.random() * 3)];
  const getResult = (u: Choice, b: Choice) =>
    u === b ? "draw" : ((u === "rock" && b === "scissors") || (u === "paper" && b === "rock") || (u === "scissors" && b === "paper")) ? "win" : "lose";
  const result = getResult(userChoice, botChoice);
  const color = result === "win" ? C.green : result === "lose" ? C.red : C.yellow;
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(color)
      .addFields(
        { name: "you",  value: userChoice, inline: true },
        { name: "bot",  value: botChoice,  inline: true },
        { name: "result", value: result === "win" ? "you win" : result === "lose" ? "you lose" : "draw", inline: true }
      ).setTimestamp()]
  });
}

// ── Meters ────────────────────────────────────────────────────────────────

function seedRandom(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) { hash = ((hash << 5) - hash) + seed.charCodeAt(i); hash |= 0; }
  return Math.abs(hash) / 2147483647;
}

function meter(userId: string, type: string): number {
  return Math.floor(seedRandom(userId + type + new Date().toDateString()) * 101);
}

function bar(val: number, len = 12): string {
  const f = Math.round((val / 100) * len);
  return "▓".repeat(f) + "░".repeat(len - f);
}

export async function handleIP(message: Message, args: string[]): Promise<void> {
  const target = message.mentions.users.first() ?? message.author;
  // Deterministic fake IPv4 from the user id so it's consistent per person.
  let h = 0;
  for (const ch of target.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const o1 = (h & 0xff) || 24;
  const o2 = (h >>> 8) & 0xff;
  const o3 = (h >>> 16) & 0xff;
  const o4 = ((h >>> 24) & 0xff) || 1;
  const ip = `${o1}.${o2}.${o3}.${o4}`;
  const port = 1024 + (h % 64000);
  const isps = ["Comcast Xfinity", "Verizon Fios", "AT&T U-verse", "Spectrum", "Cox Communications", "T-Mobile Home"];
  const cities = ["Ashburn, VA", "Dallas, TX", "Columbus, OH", "Phoenix, AZ", "Newark, NJ", "Atlanta, GA"];

  const embed = new EmbedBuilder().setColor(C.red)
    .setAuthor({ name: target.username, iconURL: target.displayAvatarURL() })
    .setTitle("IP Address Located")
    .setDescription(`Tracing <@${target.id}>...\n\`\`\`\nResolving host... done\nBypassing firewall... done\nTriangulating... done\n\`\`\``)
    .addFields(
      { name: "IP Address", value: `\`${ip}:${port}\``, inline: true },
      { name: "ISP", value: isps[h % isps.length], inline: true },
      { name: "Location", value: cities[(h >>> 4) % cities.length], inline: true },
    )
    .setFooter({ text: "this is 100% fake — just a joke, no real data" })
    .setTimestamp();
  await reply(message, { embeds: [embed] });
}

export async function handlePP(message: Message, args: string[]): Promise<void> {
  const target = message.mentions.users.first() ?? message.author;
  const size = meter(target.id, "pp");
  const visual = "8" + "=".repeat(Math.floor(size / 10)) + "D";
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.main)
      .setAuthor({ name: target.username, iconURL: target.displayAvatarURL() })
      .setDescription(`\`${visual}\`  **${size} cm**`)
      .setTimestamp()]
  });
}

export async function handleIQ(message: Message, args: string[]): Promise<void> {
  const target = message.mentions.users.first() ?? message.author;
  const iq = meter(target.id, "iq") + 50;
  const label = iq < 70 ? "below average" : iq < 100 ? "average" : iq < 130 ? "above average" : "galaxy brain";
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.blue)
      .setAuthor({ name: target.username, iconURL: target.displayAvatarURL() })
      .setDescription(`**${iq} IQ**  —  ${label}\n\`${bar(Math.min(iq - 50, 100))}\``)
      .setTimestamp()]
  });
}

export async function handleGay(message: Message, args: string[]): Promise<void> {
  const target = message.mentions.users.first() ?? message.author;
  const val = meter(target.id, "gay");
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.purple)
      .setAuthor({ name: target.username, iconURL: target.displayAvatarURL() })
      .setDescription(`**${val}%**\n\`${bar(val)}\``)
      .setFooter({ text: "gay meter" }).setTimestamp()]
  });
}

export async function handleShip(message: Message, args: string[]): Promise<void> {
  const users = message.mentions.users;
  if (users.size < 2) { await reply(message, "usage: `,ship @user1 @user2`"); return; }
  const [u1, u2] = [...users.values()];
  const val = Math.floor(seedRandom(u1.id + u2.id + "ship") * 101);
  const label = val < 20 ? "not a match" : val < 50 ? "meh" : val < 75 ? "pretty good" : val < 90 ? "great match" : "soulmates";
  const shipName = u1.displayName.slice(0, Math.ceil(u1.displayName.length / 2)) + u2.displayName.slice(Math.floor(u2.displayName.length / 2));
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.purple)
      .setDescription(`${u1}  +  ${u2}\n\n**${val}%** — ${label}  •  ship name: **${shipName}**\n\`${bar(val)}\``)
      .setFooter({ text: "ship" }).setTimestamp()]
  });
}

export async function handleRate(message: Message, args: string[]): Promise<void> {
  const thing = args.join(" ");
  if (!thing) { await reply(message, "usage: `,rate <thing>`"); return; }
  const val = Math.floor(seedRandom(thing.toLowerCase() + new Date().toDateString()) * 101);
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.yellow)
      .setDescription(`**${thing}**\n\n**${val}/100**\n\`${bar(val)}\``)
      .setFooter({ text: "rate" }).setTimestamp()]
  });
}

// ── Text transforms ───────────────────────────────────────────────────────

export async function handleMock(message: Message, args: string[]): Promise<void> {
  const text = args.join(" ");
  if (!text) { await reply(message, "usage: `,mock <text>`"); return; }
  let out = "", upper = false;
  for (const ch of text) { out += upper ? ch.toUpperCase() : ch.toLowerCase(); if (ch.trim()) upper = !upper; }
  await reply(message, out);
}

export async function handleReverse(message: Message, args: string[]): Promise<void> {
  const text = args.join(" ");
  if (!text) { await reply(message, "usage: `,reverse <text>`"); return; }
  await reply(message, [...text].reverse().join(""));
}

export async function handleUWU(message: Message, args: string[]): Promise<void> {
  const text = args.join(" ");
  if (!text) { await reply(message, "usage: `,uwu <text>`"); return; }
  const out = text
    .replace(/r|l/gi, "w").replace(/na/gi, "nya").replace(/ne/gi, "nye")
    .replace(/ni/gi, "nyi").replace(/no/gi, "nyo").replace(/nu/gi, "nyu")
    .replace(/ove/gi, "uv").replace(/th/gi, "d").replace(/!/g, " uwu!");
  await reply(message, `${out} OwO`);
}

export async function handleClap(message: Message, args: string[]): Promise<void> {
  const text = args.join(" ");
  if (!text) { await reply(message, "usage: `,clap <text>`"); return; }
  await reply(message, text.split(" ").join(" 👏 "));
}

// ── Joke / Fact / WYR / Truth / Dare ─────────────────────────────────────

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
  "Sharks are older than trees — sharks have existed for ~450 million years, trees for ~350 million.",
  "Scotland's national animal is the unicorn.",
];

const WYR = [
  "Fight 100 duck-sized horses, or 1 horse-sized duck?",
  "Lose all your money, or lose all your memories?",
  "Be able to fly, or be invisible?",
  "Never use your phone again, or never watch TV again?",
  "Always be 10 minutes late, or always be 20 minutes early?",
  "Have unlimited money but live in the past, or be broke in the future?",
  "Speak every language, or play every instrument?",
  "Only eat sweet food, or only eat savory food forever?",
  "Never be able to lie, or never be able to keep a secret?",
  "Live without internet, or without AC/heating?",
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
  "Tell everyone your most embarrassing username you've ever had.",
  "Speak only in rhymes for the next 5 minutes.",
  "Confess your most unpopular opinion.",
  "Send 'I miss you' to someone you haven't talked to in over a year.",
];

export async function handleJoke(message: Message): Promise<void> {
  const joke = JOKES[Math.floor(Math.random() * JOKES.length)];
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.yellow).setDescription(joke).setFooter({ text: "joke" }).setTimestamp()]
  });
}

export async function handleFact(message: Message): Promise<void> {
  const fact = FACTS[Math.floor(Math.random() * FACTS.length)];
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.blue).setDescription(fact).setFooter({ text: "fact" }).setTimestamp()]
  });
}

export async function handleWYR(message: Message): Promise<void> {
  const q = WYR[Math.floor(Math.random() * WYR.length)];
  const m = await message.reply({
    embeds: [new EmbedBuilder().setColor(C.purple).setDescription(`**would you rather**\n\n${q}`).setFooter({ text: "react to vote" }).setTimestamp()]
  }).catch(() => null);
  if (m) { await m.react("1️⃣").catch(() => null); await m.react("2️⃣").catch(() => null); }
}

export async function handleTruth(message: Message): Promise<void> {
  const q = TRUTHS[Math.floor(Math.random() * TRUTHS.length)];
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.green).setDescription(q).setFooter({ text: "truth" }).setTimestamp()]
  });
}

export async function handleDare(message: Message): Promise<void> {
  const d = DARES[Math.floor(Math.random() * DARES.length)];
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.red).setDescription(d).setFooter({ text: "dare" }).setTimestamp()]
  });
}

// ── ,urban ─────────────────────────────────────────────────────────────────

export async function handleUrban(message: Message, args: string[]): Promise<void> {
  const query = args.join(" ");
  if (!query) { await reply(message, "usage: `,urban <term>`"); return; }
  try {
    const res = await fetch(`https://api.urbandictionary.com/v0/define?term=${encodeURIComponent(query)}`);
    const data = await res.json() as any;
    const entry = data.list?.[0];
    if (!entry) { await reply(message, `no Urban Dictionary results for **${query}**.`); return; }
    const clean = (s: string) => s.replace(/\[([^\]]+)\]/g, "$1").slice(0, 1024);
    await reply(message, {
      embeds: [new EmbedBuilder().setColor(0x1d2439)
        .setAuthor({ name: "Urban Dictionary", iconURL: "https://i.imgur.com/VFXr0ID.jpg", url: entry.permalink })
        .setTitle(entry.word)
        .setURL(entry.permalink)
        .setDescription(clean(entry.definition))
        .addFields(
          { name: "example", value: clean(entry.example) || "—" },
          { name: "Upvotes", value: entry.thumbs_up.toLocaleString(), inline: true },
          { name: "Downvotes", value: entry.thumbs_down.toLocaleString(), inline: true },
        )
        .setFooter({ text: `by ${entry.author}` }).setTimestamp(new Date(entry.written_on))],
    });
  } catch {
    await reply(message, "failed to fetch Urban Dictionary.");
  }
}
