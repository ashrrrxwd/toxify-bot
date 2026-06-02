import { Message, EmbedBuilder, TextChannel, PermissionFlagsBits } from "discord.js";
import { setGiveaway, getActiveGiveaways, findGiveawayByMessageId } from "../../store.js";
import { Giveaway } from "../../types.js";
import { getClient } from "../../client.js";
import { endGiveaway } from "../utility/giveaway.js";
import { logger } from "../../../lib/logger.js";

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

function parseDuration(str: string): number | null {
  const match = str.match(/^(\d+)(s|m|h|d)$/i);
  if (!match) return null;
  const val = parseInt(match[1]);
  const unit = match[2].toLowerCase();
  return val * ({ s: 1000, m: 60000, h: 3600000, d: 86400000 }[unit] ?? 0);
}

function formatDuration(ms: number): string {
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const parts = [];
  if (d) parts.push(`${d}d`); if (h) parts.push(`${h}h`); if (m) parts.push(`${m}m`);
  return parts.join(" ") || "0m";
}

export async function handleGiveawayStart(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
    await reply(message, "❌ You need **Manage Server** permission."); return;
  }
  if (!message.guildId) return;

  const durationStr = args[0];
  const winnersStr = args[1];
  const prize = args.slice(2).join(" ");

  if (!durationStr || !prize) {
    await reply(message, "Usage: `,gstart <duration> <winners> <prize>`\nExample: `,gstart 1h 1 Nitro Classic`"); return;
  }

  const ms = parseDuration(durationStr);
  if (!ms || ms < 5000 || ms > 30 * 86400000) {
    await reply(message, "❌ Invalid duration. Min 5s, max 30d."); return;
  }

  const winners = parseInt(winnersStr) || 1;
  const endsAt = new Date(Date.now() + ms);
  const channel = message.channel as TextChannel;

  const embed = new EmbedBuilder()
    .setColor(0xe91e63)
    .setTitle(`🎉 GIVEAWAY — ${prize}`)
    .setDescription(`React with 🎉 to enter!\n\n**Winners:** ${winners}\n**Ends:** <t:${Math.floor(endsAt.getTime() / 1000)}:R>\n**Hosted by:** ${message.author}`)
    .setFooter({ text: `Duration: ${formatDuration(ms)}` })
    .setTimestamp(endsAt);

  const msg = await channel.send({ embeds: [embed] });
  await msg.react("🎉");

  const giveaway: Giveaway = {
    messageId: msg.id,
    channelId: channel.id,
    guildId: message.guildId,
    hostId: message.author.id,
    prize,
    winners,
    endsAt,
    ended: false,
    winnerIds: [],
  };
  setGiveaway(giveaway);

  const client = getClient();
  setTimeout(() => endGiveaway(client, giveaway), ms);

  await message.react("✅").catch(() => null);
}

export async function handleGiveawayEnd(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
    await reply(message, "❌ You need **Manage Server** permission."); return;
  }
  if (!message.guildId) return;
  const msgId = args[0];
  if (!msgId) { await reply(message, "Usage: `,gend <messageID>`"); return; }
  const giveaway = findGiveawayByMessageId(message.guildId, msgId);
  if (!giveaway || giveaway.ended) { await reply(message, "❌ Giveaway not found or already ended."); return; }
  const client = getClient();
  await endGiveaway(client, giveaway);
  await message.react("✅").catch(() => null);
}

export async function handleGiveawayReroll(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
    await reply(message, "❌ You need **Manage Server** permission."); return;
  }
  if (!message.guildId) return;
  const msgId = args[0];
  if (!msgId) { await reply(message, "Usage: `,greroll <messageID>`"); return; }
  const giveaway = findGiveawayByMessageId(message.guildId, msgId);
  if (!giveaway) { await reply(message, "❌ Giveaway not found."); return; }
  giveaway.ended = false;
  const client = getClient();
  await endGiveaway(client, giveaway, true);
  await message.react("✅").catch(() => null);
}

export async function handleGiveawayList(message: Message): Promise<void> {
  if (!message.guildId) return;
  const active = getActiveGiveaways(message.guildId);
  if (active.length === 0) { await reply(message, "No active giveaways."); return; }
  const embed = new EmbedBuilder().setColor(0xe91e63).setTitle("🎉 Active Giveaways")
    .setDescription(active.map((g) => `**${g.prize}** — <#${g.channelId}>\nEnds <t:${Math.floor(g.endsAt.getTime() / 1000)}:R> | ${g.winners} winner(s)\nID: \`${g.messageId}\``).join("\n\n"));
  await reply(message, { embeds: [embed] });
}
