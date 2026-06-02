import { Message, EmbedBuilder } from "discord.js";
import { getEconomyUser, setEconomyUser, getTopUsers } from "../../store.js";

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

const DAILY = 500;
const DAILY_CD = 24 * 60 * 60 * 1000;
const WORK_CD = 60 * 60 * 1000;
const ROB_CD = 30 * 60 * 1000;

const JOBS = [
  { name: "programmer", min: 100, max: 250 },
  { name: "chef", min: 80, max: 200 },
  { name: "delivery driver", min: 60, max: 180 },
  { name: "streamer", min: 50, max: 300 },
  { name: "barista", min: 70, max: 150 },
  { name: "mechanic", min: 90, max: 220 },
];

export async function handleBalance(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const target = message.mentions.users.first() ?? message.author;
  const eco = getEconomyUser(target.id, message.guildId);
  const embed = new EmbedBuilder().setColor(0xf1c40f).setTitle(`💰 ${target.username}'s Balance`)
    .setThumbnail(target.displayAvatarURL())
    .addFields(
      { name: "Wallet", value: `💵 ${eco.balance.toLocaleString()}`, inline: true },
      { name: "Bank", value: `🏦 ${eco.bank.toLocaleString()}`, inline: true },
      { name: "Net Worth", value: `💰 ${(eco.balance + eco.bank).toLocaleString()}`, inline: true }
    ).setTimestamp();
  await reply(message, { embeds: [embed] });
}

export async function handleDaily(message: Message): Promise<void> {
  if (!message.guildId) return;
  const eco = getEconomyUser(message.author.id, message.guildId);
  const now = Date.now();
  if (eco.lastDaily) {
    const elapsed = now - new Date(eco.lastDaily).getTime();
    if (elapsed < DAILY_CD) {
      const rem = DAILY_CD - elapsed;
      const h = Math.floor(rem / 3600000);
      const m = Math.floor((rem % 3600000) / 60000);
      await reply(message, `⏰ Daily already claimed. Come back in **${h}h ${m}m**.`); return;
    }
  }
  setEconomyUser(message.author.id, message.guildId, { balance: eco.balance + DAILY, lastDaily: new Date() });
  await reply(message, { embeds: [new EmbedBuilder().setColor(0xf1c40f).setTitle("🎁 Daily Claimed!").setDescription(`You received **${DAILY.toLocaleString()} coins**!\nNew balance: **${(eco.balance + DAILY).toLocaleString()}**`).setTimestamp()] });
}

export async function handleWork(message: Message): Promise<void> {
  if (!message.guildId) return;
  const eco = getEconomyUser(message.author.id, message.guildId);
  const now = Date.now();
  if (eco.lastWork) {
    const elapsed = now - new Date(eco.lastWork).getTime();
    if (elapsed < WORK_CD) {
      const m = Math.ceil((WORK_CD - elapsed) / 60000);
      await reply(message, `😴 You're tired! Rest **${m} more minute(s)**.`); return;
    }
  }
  const job = JOBS[Math.floor(Math.random() * JOBS.length)];
  const earned = Math.floor(Math.random() * (job.max - job.min + 1)) + job.min;
  setEconomyUser(message.author.id, message.guildId, { balance: eco.balance + earned, lastWork: new Date() });
  await reply(message, { embeds: [new EmbedBuilder().setColor(0x2ecc71).setTitle("💼 Work Complete!").setDescription(`You worked as a **${job.name}** and earned **${earned.toLocaleString()} coins**!\nBalance: **${(eco.balance + earned).toLocaleString()}**`).setTimestamp()] });
}

export async function handleDeposit(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const eco = getEconomyUser(message.author.id, message.guildId);
  const raw = args[0];
  if (!raw) { await reply(message, "Usage: `,deposit <amount|all>`"); return; }
  const amount = raw.toLowerCase() === "all" ? eco.balance : parseInt(raw);
  if (isNaN(amount) || amount <= 0) { await reply(message, "❌ Invalid amount."); return; }
  if (amount > eco.balance) { await reply(message, `❌ You only have **${eco.balance.toLocaleString()}** in your wallet.`); return; }
  setEconomyUser(message.author.id, message.guildId, { balance: eco.balance - amount, bank: eco.bank + amount });
  await reply(message, `🏦 Deposited **${amount.toLocaleString()} coins**. Bank: **${(eco.bank + amount).toLocaleString()}**`);
}

export async function handleWithdraw(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const eco = getEconomyUser(message.author.id, message.guildId);
  const raw = args[0];
  if (!raw) { await reply(message, "Usage: `,withdraw <amount|all>`"); return; }
  const amount = raw.toLowerCase() === "all" ? eco.bank : parseInt(raw);
  if (isNaN(amount) || amount <= 0) { await reply(message, "❌ Invalid amount."); return; }
  if (amount > eco.bank) { await reply(message, `❌ You only have **${eco.bank.toLocaleString()}** in your bank.`); return; }
  setEconomyUser(message.author.id, message.guildId, { balance: eco.balance + amount, bank: eco.bank - amount });
  await reply(message, `💵 Withdrew **${amount.toLocaleString()} coins**. Wallet: **${(eco.balance + amount).toLocaleString()}**`);
}

export async function handleRob(message: Message): Promise<void> {
  if (!message.guildId) return;
  const target = message.mentions.users.first();
  if (!target) { await reply(message, "Usage: `,rob @user`"); return; }
  if (target.id === message.author.id || target.bot) { await reply(message, "❌ Invalid target."); return; }
  const robber = getEconomyUser(message.author.id, message.guildId);
  const victim = getEconomyUser(target.id, message.guildId);
  const now = Date.now();
  if (robber.lastRob) {
    const elapsed = now - new Date(robber.lastRob).getTime();
    if (elapsed < ROB_CD) {
      const m = Math.ceil((ROB_CD - elapsed) / 60000);
      await reply(message, `🚔 Lay low for **${m} more minute(s)**.`); return;
    }
  }
  if (victim.balance < 50) { await reply(message, `${target.username} is too broke to rob!`); return; }
  setEconomyUser(message.author.id, message.guildId, { lastRob: new Date() });
  if (Math.random() < 0.45) {
    const stolen = Math.floor(victim.balance * (Math.random() * 0.4 + 0.1));
    setEconomyUser(target.id, message.guildId, { balance: victim.balance - stolen });
    setEconomyUser(message.author.id, message.guildId, { balance: robber.balance + stolen });
    await reply(message, { embeds: [new EmbedBuilder().setColor(0xe74c3c).setTitle("🦹 Robbery Successful!").setDescription(`You stole **${stolen.toLocaleString()} coins** from ${target.username}!`).setTimestamp()] });
  } else {
    const fine = Math.min(Math.floor(robber.balance * (Math.random() * 0.2 + 0.05)), robber.balance);
    setEconomyUser(message.author.id, message.guildId, { balance: robber.balance - fine });
    await reply(message, { embeds: [new EmbedBuilder().setColor(0x95a5a6).setTitle("🚔 Robbery Failed!").setDescription(`You got caught! Paid a fine of **${fine.toLocaleString()} coins**.`).setTimestamp()] });
  }
}

export async function handleLeaderboard(message: Message): Promise<void> {
  if (!message.guildId) return;
  const top = getTopUsers(message.guildId, 10);
  const medals = ["🥇", "🥈", "🥉"];
  const lines = top.map((u, i) => `${medals[i] ?? `**${i + 1}.**`} <@${u.userId}> — **${(u.balance + u.bank).toLocaleString()} coins**`);
  const embed = new EmbedBuilder().setColor(0xf1c40f).setTitle("💰 Economy Leaderboard")
    .setDescription(lines.length > 0 ? lines.join("\n") : "No users yet.").setTimestamp();
  await reply(message, { embeds: [embed] });
}

export async function handleGive(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const target = message.mentions.users.first();
  const amount = parseInt(args[1]);
  if (!target || isNaN(amount) || amount <= 0) { await reply(message, "Usage: `,give @user <amount>`"); return; }
  if (target.id === message.author.id || target.bot) { await reply(message, "❌ Invalid target."); return; }
  const sender = getEconomyUser(message.author.id, message.guildId);
  if (amount > sender.balance) { await reply(message, `❌ You only have **${sender.balance.toLocaleString()}** in your wallet.`); return; }
  const receiver = getEconomyUser(target.id, message.guildId);
  setEconomyUser(message.author.id, message.guildId, { balance: sender.balance - amount });
  setEconomyUser(target.id, message.guildId, { balance: receiver.balance + amount });
  await reply(message, `✅ Gave **${amount.toLocaleString()} coins** to ${target.username}.`);
}

// ── Shop ─────────────────────────────────────────────────────────────────

import { SHOP_ITEMS, getInventory, addInventoryItem, hasInventoryItem, createBJGame, deleteBJGame, getBJGame } from "../../store.js";
import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";

export async function handleShop(message: Message): Promise<void> {
  const embed = new EmbedBuilder().setColor(0xf1c40f).setTitle("🛒 Shop")
    .setDescription("Use `,buy <item name>` to purchase an item.")
    .addFields(SHOP_ITEMS.map((i) => ({ name: `${i.emoji} ${i.name} — ${i.price.toLocaleString()} coins`, value: i.description, inline: false })))
    .setTimestamp();
  await reply(message, { embeds: [embed] });
}

export async function handleBuy(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const query = args.join(" ").toLowerCase();
  if (!query) { await reply(message, "Usage: `,buy <item name>`  or  `,shop` to see items"); return; }
  const item = SHOP_ITEMS.find((i) => i.name.toLowerCase().includes(query) || i.id.includes(query.replace(/ /g, "_")));
  if (!item) { await reply(message, `❌ Item not found. Use \`,shop\` to see available items.`); return; }
  const eco = getEconomyUser(message.author.id, message.guildId);
  if (eco.balance < item.price) { await reply(message, `❌ Not enough coins. You need **${item.price.toLocaleString()}** but have **${eco.balance.toLocaleString()}**.`); return; }
  setEconomyUser(message.author.id, message.guildId, { balance: eco.balance - item.price });
  addInventoryItem(message.author.id, message.guildId, item.id);
  await reply(message, { embeds: [new EmbedBuilder().setColor(0x2ecc71).setTitle(`${item.emoji} Purchased!`)
    .setDescription(`You bought **${item.name}** for **${item.price.toLocaleString()} coins**!\nNew balance: **${(eco.balance - item.price).toLocaleString()}**`).setTimestamp()] });
}

export async function handleInventory(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const target = message.mentions.users.first() ?? message.author;
  const inv = getInventory(target.id, message.guildId);
  if (inv.size === 0) {
    await reply(message, { embeds: [new EmbedBuilder().setColor(0x95a5a6).setTitle(`🎒 ${target.displayName}'s Inventory`).setDescription("Empty inventory. Use `,shop` to buy items!").setTimestamp()] });
    return;
  }
  const lines = [...inv.entries()].map(([id, qty]) => {
    const item = SHOP_ITEMS.find((s) => s.id === id);
    return item ? `${item.emoji} **${item.name}** × ${qty}` : `\`${id}\` × ${qty}`;
  });
  await reply(message, { embeds: [new EmbedBuilder().setColor(0xf1c40f).setTitle(`🎒 ${target.displayName}'s Inventory`).setDescription(lines.join("\n")).setTimestamp()] });
}

// ── Blackjack ─────────────────────────────────────────────────────────────

const SUITS = ["♠️","♥️","♦️","♣️"];
const RANKS = ["A","2","3","4","5","6","7","8","9","10","J","Q","K"];

function makeDeck(): string[] {
  const d: string[] = [];
  for (const s of SUITS) for (const r of RANKS) d.push(`${r}${s}`);
  return d.sort(() => Math.random() - 0.5);
}

function cardValue(card: string): number {
  const rank = card.replace(/[♠️♥️♦️♣️]/g, "").trim();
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
  return new EmbedBuilder().setColor(color).setTitle("🃏 Blackjack")
    .addFields(
      { name: `Your Hand (${handTotal(playerHand)})`, value: playerHand.join(" "), inline: false },
      { name: `Dealer's Hand${showDealer ? ` (${handTotal(dealerHand)})` : ""}`, value: showDealer ? dealerHand.join(" ") : `${dealerHand[0]} 🂠`, inline: false }
    ).setDescription(status).setFooter({ text: `Bet: ${bet.toLocaleString()} coins` }).setTimestamp();
}

export async function handleBlackjack(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const bet = parseInt(args[0]);
  if (isNaN(bet) || bet < 10) { await reply(message, "Usage: `,blackjack <bet>` (min 10)"); return; }
  const eco = getEconomyUser(message.author.id, message.guildId);
  if (bet > eco.balance) { await reply(message, `❌ Insufficient coins. Balance: **${eco.balance.toLocaleString()}**`); return; }

  const deck = makeDeck();
  const playerHand = [deck.pop()!, deck.pop()!];
  const dealerHand = [deck.pop()!, deck.pop()!];

  setEconomyUser(message.author.id, message.guildId, { balance: eco.balance - bet });

  const playerTotal = handTotal(playerHand);
  if (playerTotal === 21) {
    const winnings = Math.floor(bet * 1.5);
    setEconomyUser(message.author.id, message.guildId, { balance: eco.balance - bet + bet + winnings });
    await reply(message, { embeds: [bjEmbed(playerHand, dealerHand, bet, `🎉 **Blackjack!** You win **${winnings.toLocaleString()} coins**!`, 0x2ecc71, true)] });
    return;
  }

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId("bj_hit").setLabel("Hit").setStyle(ButtonStyle.Primary).setEmoji("🃏"),
    new ButtonBuilder().setCustomId("bj_stand").setLabel("Stand").setStyle(ButtonStyle.Secondary).setEmoji("✋"),
  );

  const msg = await message.reply({ embeds: [bjEmbed(playerHand, dealerHand, bet, "Your turn — Hit or Stand?", 0x5865f2)], components: [row] }).catch(() => null);
  if (!msg) return;

  createBJGame(msg.id, { userId: message.author.id, guildId: message.guildId, bet, playerHand, dealerHand, deck });
}
