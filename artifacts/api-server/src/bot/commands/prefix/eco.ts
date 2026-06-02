import { Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";
import { getEconomyUser, setEconomyUser, getTopUsers } from "../../store.js";

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

const C = { main: 0x2b2d31, gold: 0xf0b132, green: 0x27ae60, red: 0xc0392b, grey: 0x4e5058 };

const DAILY = 500;
const DAILY_CD = 24 * 60 * 60 * 1000;
const WORK_CD = 60 * 60 * 1000;
const ROB_CD = 30 * 60 * 1000;

const JOBS = [
  { name: "programmer",      min: 100, max: 250 },
  { name: "chef",            min: 80,  max: 200 },
  { name: "delivery driver", min: 60,  max: 180 },
  { name: "streamer",        min: 50,  max: 300 },
  { name: "barista",         min: 70,  max: 150 },
  { name: "mechanic",        min: 90,  max: 220 },
];

export function buildBalanceEmbed(target: { username: string; displayAvatarURL(): string }, eco: { balance: number; bank: number }): EmbedBuilder {
  return new EmbedBuilder().setColor(C.gold)
    .setAuthor({ name: target.username, iconURL: target.displayAvatarURL() })
    .addFields(
      { name: "wallet",    value: eco.balance.toLocaleString(),              inline: true },
      { name: "bank",      value: eco.bank.toLocaleString(),                 inline: true },
      { name: "net worth", value: (eco.balance + eco.bank).toLocaleString(), inline: true }
    ).setTimestamp();
}

export function balanceRow(userId: string, guildId: string): ActionRowBuilder<ButtonBuilder> {
  const key = `${userId}:${guildId}`;
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`eco_dep_${key}`).setLabel("Deposit All").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`eco_wit_${key}`).setLabel("Withdraw All").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`eco_shop_${key}`).setLabel("Shop").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`eco_lb_${key}`).setLabel("Leaderboard").setStyle(ButtonStyle.Secondary),
  );
}

export async function handleBalance(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const target = message.mentions.users.first() ?? message.author;
  const eco = getEconomyUser(target.id, message.guildId);
  const isSelf = target.id === message.author.id;
  await reply(message, {
    embeds: [buildBalanceEmbed(target, eco)],
    components: isSelf ? [balanceRow(message.author.id, message.guildId)] : [],
  });
}

export async function handleDaily(message: Message): Promise<void> {
  if (!message.guildId) return;
  const eco = getEconomyUser(message.author.id, message.guildId);
  const now = Date.now();
  if (eco.lastDaily) {
    const elapsed = now - new Date(eco.lastDaily).getTime();
    if (elapsed < DAILY_CD) {
      const rem = DAILY_CD - elapsed;
      const h = Math.floor(rem / 3600000), m = Math.floor((rem % 3600000) / 60000);
      await reply(message, `daily already claimed — come back in **${h}h ${m}m**.`); return;
    }
  }
  setEconomyUser(message.author.id, message.guildId, { balance: eco.balance + DAILY, lastDaily: new Date() });
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.green)
      .setDescription(`**+${DAILY.toLocaleString()} coins** claimed  •  new balance: **${(eco.balance + DAILY).toLocaleString()}**`)
      .setFooter({ text: "daily reward" }).setTimestamp()]
  });
}

export async function handleWork(message: Message): Promise<void> {
  if (!message.guildId) return;
  const eco = getEconomyUser(message.author.id, message.guildId);
  const now = Date.now();
  if (eco.lastWork) {
    const elapsed = now - new Date(eco.lastWork).getTime();
    if (elapsed < WORK_CD) {
      const m = Math.ceil((WORK_CD - elapsed) / 60000);
      await reply(message, `you're tired — rest for **${m} more minute${m !== 1 ? "s" : ""}**.`); return;
    }
  }
  const job = JOBS[Math.floor(Math.random() * JOBS.length)];
  const earned = Math.floor(Math.random() * (job.max - job.min + 1)) + job.min;
  setEconomyUser(message.author.id, message.guildId, { balance: eco.balance + earned, lastWork: new Date() });
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.green)
      .setDescription(`worked as a **${job.name}** and earned **+${earned.toLocaleString()} coins**  •  balance: **${(eco.balance + earned).toLocaleString()}**`)
      .setFooter({ text: "work" }).setTimestamp()]
  });
}

export async function handleDeposit(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const eco = getEconomyUser(message.author.id, message.guildId);
  const raw = args[0];
  if (!raw) { await reply(message, "usage: `,deposit <amount|all>`"); return; }
  const amount = raw.toLowerCase() === "all" ? eco.balance : parseInt(raw);
  if (isNaN(amount) || amount <= 0) { await reply(message, "invalid amount."); return; }
  if (amount > eco.balance) { await reply(message, `insufficient funds — wallet: **${eco.balance.toLocaleString()}**`); return; }
  setEconomyUser(message.author.id, message.guildId, { balance: eco.balance - amount, bank: eco.bank + amount });
  await reply(message, `deposited **${amount.toLocaleString()}** coins  •  bank: **${(eco.bank + amount).toLocaleString()}**`);
}

export async function handleWithdraw(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const eco = getEconomyUser(message.author.id, message.guildId);
  const raw = args[0];
  if (!raw) { await reply(message, "usage: `,withdraw <amount|all>`"); return; }
  const amount = raw.toLowerCase() === "all" ? eco.bank : parseInt(raw);
  if (isNaN(amount) || amount <= 0) { await reply(message, "invalid amount."); return; }
  if (amount > eco.bank) { await reply(message, `insufficient funds — bank: **${eco.bank.toLocaleString()}**`); return; }
  setEconomyUser(message.author.id, message.guildId, { balance: eco.balance + amount, bank: eco.bank - amount });
  await reply(message, `withdrew **${amount.toLocaleString()}** coins  •  wallet: **${(eco.balance + amount).toLocaleString()}**`);
}

export async function handleRob(message: Message): Promise<void> {
  if (!message.guildId) return;
  const target = message.mentions.users.first();
  if (!target) { await reply(message, "usage: `,rob @user`"); return; }
  if (target.id === message.author.id || target.bot) { await reply(message, "invalid target."); return; }
  const robber = getEconomyUser(message.author.id, message.guildId);
  const victim = getEconomyUser(target.id, message.guildId);
  const now = Date.now();
  if (robber.lastRob) {
    const elapsed = now - new Date(robber.lastRob).getTime();
    if (elapsed < ROB_CD) {
      const m = Math.ceil((ROB_CD - elapsed) / 60000);
      await reply(message, `lay low — **${m} minute${m !== 1 ? "s" : ""}** remaining.`); return;
    }
  }
  if (victim.balance < 50) { await reply(message, `${target.username} doesn't have enough to rob.`); return; }
  setEconomyUser(message.author.id, message.guildId, { lastRob: new Date() });
  if (Math.random() < 0.45) {
    const stolen = Math.floor(victim.balance * (Math.random() * 0.4 + 0.1));
    setEconomyUser(target.id, message.guildId, { balance: victim.balance - stolen });
    setEconomyUser(message.author.id, message.guildId, { balance: robber.balance + stolen });
    await reply(message, {
      embeds: [new EmbedBuilder().setColor(C.green)
        .setAuthor({ name: target.tag, iconURL: target.displayAvatarURL() })
        .setDescription(`stolen: **+${stolen.toLocaleString()} coins**`)
        .setFooter({ text: `robbed by ${message.author.tag}` }).setTimestamp()]
    });
  } else {
    const fine = Math.min(Math.floor(robber.balance * (Math.random() * 0.2 + 0.05)), robber.balance);
    setEconomyUser(message.author.id, message.guildId, { balance: robber.balance - fine });
    await reply(message, {
      embeds: [new EmbedBuilder().setColor(C.red)
        .setDescription(`caught in the act — fined **${fine.toLocaleString()} coins**`)
        .setFooter({ text: "robbery failed" }).setTimestamp()]
    });
  }
}

export async function handleLeaderboard(message: Message): Promise<void> {
  if (!message.guildId) return;
  const top = getTopUsers(message.guildId, 10);
  const lines = top.map((u, i) => `\`${String(i + 1).padStart(2)}\`  <@${u.userId}>  —  **${(u.balance + u.bank).toLocaleString()}**`);
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.gold)
      .setTitle("economy leaderboard")
      .setDescription(lines.length > 0 ? lines.join("\n") : "no data yet.")
      .setTimestamp()]
  });
}

export async function handleGive(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const target = message.mentions.users.first();
  const amount = parseInt(args[1]);
  if (!target || isNaN(amount) || amount <= 0) { await reply(message, "usage: `,give @user <amount>`"); return; }
  if (target.id === message.author.id || target.bot) { await reply(message, "invalid target."); return; }
  const sender = getEconomyUser(message.author.id, message.guildId);
  if (amount > sender.balance) { await reply(message, `insufficient funds — wallet: **${sender.balance.toLocaleString()}**`); return; }
  const receiver = getEconomyUser(target.id, message.guildId);
  setEconomyUser(message.author.id, message.guildId, { balance: sender.balance - amount });
  setEconomyUser(target.id, message.guildId, { balance: receiver.balance + amount });
  await reply(message, `sent **${amount.toLocaleString()} coins** to ${target.username}.`);
}

// ── Shop ──────────────────────────────────────────────────────────────────

import { SHOP_ITEMS, getInventory, addInventoryItem, addCase, getCaseTypeById, createBJGame } from "../../store.js";

export async function handleShop(message: Message): Promise<void> {
  const lines = SHOP_ITEMS.map((i) => `**${i.name}**  —  ${i.price.toLocaleString()} coins\n${i.description}`);
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.gold)
      .setTitle("shop")
      .setDescription(lines.join("\n\n"))
      .setFooter({ text: "use ,buy <name> to purchase" })
      .setTimestamp()]
  });
}

export async function handleBuy(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const query = args.join(" ").toLowerCase();
  if (!query) { await reply(message, "usage: `,buy <item name>`"); return; }
  const item = SHOP_ITEMS.find((i) => i.name.toLowerCase().includes(query) || i.id.includes(query.replace(/ /g, "_")));
  if (!item) { await reply(message, `item not found — use \`,shop\` to see available items.`); return; }
  const eco = getEconomyUser(message.author.id, message.guildId);
  if (eco.balance < item.price) { await reply(message, `not enough coins — need **${item.price.toLocaleString()}**, have **${eco.balance.toLocaleString()}**.`); return; }
  setEconomyUser(message.author.id, message.guildId, { balance: eco.balance - item.price });
  // Cases go into the case inventory; everything else goes into regular inventory
  const caseType = getCaseTypeById(item.id);
  if (caseType) {
    addCase(message.author.id, message.guildId, item.id, 1);
  } else {
    addInventoryItem(message.author.id, message.guildId, item.id);
  }
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.green)
      .setDescription(`purchased **${item.name}** for **${item.price.toLocaleString()} coins**  •  balance: **${(eco.balance - item.price).toLocaleString()}**`)
      .setFooter({ text: "shop" }).setTimestamp()]
  });
}

export async function handleInventory(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const target = message.mentions.users.first() ?? message.author;
  const inv = getInventory(target.id, message.guildId);
  if (inv.size === 0) {
    await reply(message, {
      embeds: [new EmbedBuilder().setColor(C.grey)
        .setAuthor({ name: `${target.username}'s inventory`, iconURL: target.displayAvatarURL() })
        .setDescription("nothing here — use `,shop` to browse items.")
        .setTimestamp()]
    });
    return;
  }
  // Filter out animal: and case: keys — those have their own commands (,zoo / ,cases)
  const shopEntries = [...inv.entries()].filter(([id]) => !id.startsWith("animal:") && !id.startsWith("case:"));
  if (shopEntries.length === 0) {
    await reply(message, {
      embeds: [new EmbedBuilder().setColor(C.grey)
        .setAuthor({ name: `${target.username}'s inventory`, iconURL: target.displayAvatarURL() })
        .setDescription("nothing here — use `,shop` to browse items.\n*animals: `,zoo`  •  cases: `,cases`*")
        .setTimestamp()]
    });
    return;
  }
  const lines = shopEntries.map(([id, qty]) => {
    const item = SHOP_ITEMS.find((s) => s.id === id);
    return item ? `${item.emoji} **${item.name}** × ${qty}` : `\`${id}\` × ${qty}`;
  });
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.gold)
      .setAuthor({ name: `${target.username}'s inventory`, iconURL: target.displayAvatarURL() })
      .setDescription(lines.join("\n")).setTimestamp()]
  });
}

// ── Blackjack ─────────────────────────────────────────────────────────────

const SUITS = ["♠","♥","♦","♣"];
const RANKS = ["A","2","3","4","5","6","7","8","9","10","J","Q","K"];

function makeDeck(): string[] {
  const d: string[] = [];
  for (const s of SUITS) for (const r of RANKS) d.push(`${r}${s}`);
  return d.sort(() => Math.random() - 0.5);
}

function cardValue(card: string): number {
  const rank = card.replace(/[♠♥♦♣]/g, "").trim();
  if (["J","Q","K"].includes(rank)) return 10;
  if (rank === "A") return 11;
  return parseInt(rank);
}

function handTotal(hand: string[]): number {
  let total = hand.reduce((s, c) => s + cardValue(c), 0);
  let aces = hand.filter(c => c.startsWith("A")).length;
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return total;
}

function bjEmbed(playerHand: string[], dealerHand: string[], bet: number, status: string, color: number, showDealer = false): EmbedBuilder {
  return new EmbedBuilder().setColor(color)
    .setTitle("blackjack")
    .addFields(
      { name: `your hand  (${handTotal(playerHand)})`,     value: `\`${playerHand.join("  ")}\``, inline: false },
      { name: `dealer's hand${showDealer ? `  (${handTotal(dealerHand)})` : ""}`, value: showDealer ? `\`${dealerHand.join("  ")}\`` : `\`${dealerHand[0]}  ??\``, inline: false }
    )
    .setDescription(status)
    .setFooter({ text: `bet: ${bet.toLocaleString()} coins` })
    .setTimestamp();
}

export async function handleBlackjack(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const bet = parseInt(args[0]);
  if (isNaN(bet) || bet < 10) { await reply(message, "usage: `,blackjack <bet>` (min 10)"); return; }
  const eco = getEconomyUser(message.author.id, message.guildId);
  if (bet > eco.balance) { await reply(message, `insufficient funds — balance: **${eco.balance.toLocaleString()}**`); return; }

  const deck = makeDeck();
  const playerHand = [deck.pop()!, deck.pop()!];
  const dealerHand = [deck.pop()!, deck.pop()!];

  setEconomyUser(message.author.id, message.guildId, { balance: eco.balance - bet });

  const playerTotal = handTotal(playerHand);
  if (playerTotal === 21) {
    const winnings = Math.floor(bet * 1.5);
    setEconomyUser(message.author.id, message.guildId, { balance: eco.balance - bet + bet + winnings });
    await reply(message, { embeds: [bjEmbed(playerHand, dealerHand, bet, `blackjack — **+${winnings.toLocaleString()} coins**`, C.green, true)] });
    return;
  }

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId("bj_hit").setLabel("Hit").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("bj_stand").setLabel("Stand").setStyle(ButtonStyle.Secondary),
  );

  const msg = await message.reply({ embeds: [bjEmbed(playerHand, dealerHand, bet, "hit or stand?", C.main)], components: [row] }).catch(() => null);
  if (!msg) return;

  createBJGame(msg.id, { userId: message.author.id, guildId: message.guildId, bet, playerHand, dealerHand, deck });
}
