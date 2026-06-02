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
