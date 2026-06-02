import { Message, EmbedBuilder, PermissionFlagsBits, TextChannel } from "discord.js";
import { addWarning, getWarnings, removeWarning, clearWarnings } from "../../store.js";
import { randomUUID } from "crypto";

function parseDuration(str: string): number | null {
  const match = str.match(/^(\d+)(s|m|h|d)$/i);
  if (!match) return null;
  const val = parseInt(match[1]);
  const unit = match[2].toLowerCase();
  return val * ({ s: 1000, m: 60000, h: 3600000, d: 86400000 }[unit] ?? 0);
}

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

export async function handleBan(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.BanMembers)) {
    await reply(message, "❌ You need **Ban Members** permission."); return;
  }
  const target = message.mentions.users.first();
  if (!target) { await reply(message, `Usage: \`,ban @user [reason]\``); return; }
  const reason = args.slice(1).join(" ") || "No reason provided";
  const m = await message.guild?.members.fetch(target.id).catch(() => null);
  if (m && !m.bannable) { await reply(message, "❌ I cannot ban that user."); return; }
  await message.guild?.members.ban(target.id, { reason: `${message.author.tag}: ${reason}` });
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(0xe74c3c).setTitle("🔨 User Banned")
      .addFields({ name: "User", value: `${target.tag}`, inline: true }, { name: "Moderator", value: message.author.tag, inline: true }, { name: "Reason", value: reason }).setTimestamp()]
  });
}

export async function handleKick(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.KickMembers)) {
    await reply(message, "❌ You need **Kick Members** permission."); return;
  }
  const target = message.mentions.users.first();
  if (!target) { await reply(message, "Usage: `,kick @user [reason]`"); return; }
  const reason = args.slice(1).join(" ") || "No reason provided";
  const m = await message.guild?.members.fetch(target.id).catch(() => null);
  if (!m) { await reply(message, "❌ User not found in this server."); return; }
  if (!m.kickable) { await reply(message, "❌ I cannot kick that user."); return; }
  await m.kick(`${message.author.tag}: ${reason}`);
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(0xe67e22).setTitle("👢 User Kicked")
      .addFields({ name: "User", value: `${target.tag}`, inline: true }, { name: "Moderator", value: message.author.tag, inline: true }, { name: "Reason", value: reason }).setTimestamp()]
  });
}

export async function handleMute(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ModerateMembers)) {
    await reply(message, "❌ You need **Moderate Members** permission."); return;
  }
  const target = message.mentions.users.first();
  const durStr = args[1];
  if (!target || !durStr) { await reply(message, "Usage: `,mute @user <duration> [reason]`  e.g. `,mute @user 10m spamming`"); return; }
  const ms = parseDuration(durStr);
  if (!ms || ms > 2419200000) { await reply(message, "❌ Invalid duration. Use `10m`, `1h`, `7d` (max 28d)."); return; }
  const m = await message.guild?.members.fetch(target.id).catch(() => null);
  if (!m) { await reply(message, "❌ User not found."); return; }
  const reason = args.slice(2).join(" ") || "No reason provided";
  await m.timeout(ms, `${message.author.tag}: ${reason}`);
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(0xf39c12).setTitle("🔇 User Muted")
      .addFields({ name: "User", value: `${target.tag}`, inline: true }, { name: "Duration", value: durStr, inline: true }, { name: "Reason", value: reason }).setTimestamp()]
  });
}

export async function handleUnmute(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ModerateMembers)) {
    await reply(message, "❌ You need **Moderate Members** permission."); return;
  }
  const target = message.mentions.users.first();
  if (!target) { await reply(message, "Usage: `,unmute @user`"); return; }
  const m = await message.guild?.members.fetch(target.id).catch(() => null);
  if (!m) { await reply(message, "❌ User not found."); return; }
  await m.timeout(null);
  await reply(message, `✅ Unmuted **${target.tag}**.`);
}

export async function handleWarn(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ModerateMembers)) {
    await reply(message, "❌ You need **Moderate Members** permission."); return;
  }
  const target = message.mentions.users.first();
  if (!target) { await reply(message, "Usage: `,warn @user <reason>`"); return; }
  const reason = args.slice(1).join(" ") || "No reason provided";
  if (!message.guildId) return;
  addWarning({ id: randomUUID(), userId: target.id, guildId: message.guildId, moderatorId: message.author.id, reason, createdAt: new Date() });
  const total = getWarnings(target.id, message.guildId).length;
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(0xf1c40f).setTitle("⚠️ User Warned")
      .addFields({ name: "User", value: `${target.tag}`, inline: true }, { name: "Total Warnings", value: `${total}`, inline: true }, { name: "Reason", value: reason }).setTimestamp()]
  });
}

export async function handleWarnings(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ModerateMembers)) {
    await reply(message, "❌ You need **Moderate Members** permission."); return;
  }
  const sub = args[0]?.toLowerCase();
  if (!message.guildId) return;

  if (!sub || sub === "list") {
    const target = message.mentions.users.first();
    if (!target) { await reply(message, "Usage: `,warnings @user`"); return; }
    const warns = getWarnings(target.id, message.guildId);
    const embed = new EmbedBuilder().setColor(0x3498db).setTitle(`Warnings for ${target.tag}`)
      .setDescription(warns.length === 0 ? "No warnings." : warns.map((w, i) => `**${i + 1}.** \`${w.id.slice(0, 8)}\` — ${w.reason}\n   by <@${w.moderatorId}> • ${w.createdAt.toLocaleDateString()}`).join("\n\n"))
      .setFooter({ text: `Total: ${warns.length}` });
    await reply(message, { embeds: [embed] });
  } else if (sub === "remove" || sub === "rm") {
    const target = message.mentions.users.first();
    const warnId = args[2];
    if (!target || !warnId) { await reply(message, "Usage: `,warnings remove @user <id>`"); return; }
    const removed = removeWarning(target.id, message.guildId, warnId);
    await reply(message, removed ? `✅ Removed warning \`${warnId}\` from ${target.tag}.` : "❌ Warning not found.");
  } else if (sub === "clear") {
    const target = message.mentions.users.first();
    if (!target) { await reply(message, "Usage: `,warnings clear @user`"); return; }
    const count = clearWarnings(target.id, message.guildId);
    await reply(message, `✅ Cleared **${count}** warning(s) from ${target.tag}.`);
  }
}

export async function handlePurge(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageMessages)) {
    await reply(message, "❌ You need **Manage Messages** permission."); return;
  }
  const amount = parseInt(args[0]);
  if (isNaN(amount) || amount < 1 || amount > 100) { await reply(message, "Usage: `,purge <1-100>`"); return; }
  await message.delete().catch(() => null);
  const ch = message.channel as TextChannel;
  const msgs = await ch.messages.fetch({ limit: amount });
  const filterUser = message.mentions.users.first();
  const toDelete = filterUser ? msgs.filter((m) => m.author.id === filterUser.id) : msgs;
  const deleted = await ch.bulkDelete(toDelete, true);
  const notice = await ch.send(`🗑️ Deleted **${deleted.size}** message(s).`);
  setTimeout(() => notice.delete().catch(() => null), 3000);
}

export async function handleUnban(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.BanMembers)) {
    await reply(message, "❌ You need **Ban Members** permission."); return;
  }
  const userId = args[0];
  if (!userId) { await reply(message, "Usage: `,unban <userID>`"); return; }
  try {
    await message.guild?.bans.remove(userId);
    await reply(message, `✅ Unbanned user \`${userId}\`.`);
  } catch {
    await reply(message, "❌ Could not unban that user. They may not be banned.");
  }
}

export async function handleSlowmode(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    await reply(message, "❌ You need **Manage Channels** permission."); return;
  }
  const seconds = parseInt(args[0]);
  if (isNaN(seconds) || seconds < 0 || seconds > 21600) { await reply(message, "Usage: `,slowmode <0-21600>`"); return; }
  const ch = message.channel as TextChannel;
  await ch.setRateLimitPerUser(seconds);
  await reply(message, seconds === 0 ? `✅ Slowmode **disabled** in ${ch}.` : `✅ Slowmode set to **${seconds}s** in ${ch}.`);
}

export async function handleLock(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    await reply(message, "❌ You need **Manage Channels** permission."); return;
  }
  const ch = message.channel as TextChannel;
  const everyone = message.guild?.roles.everyone;
  if (!everyone) return;
  await ch.permissionOverwrites.edit(everyone, { SendMessages: false });
  await reply(message, `🔒 ${ch} has been **locked**.`);
}

export async function handleUnlock(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    await reply(message, "❌ You need **Manage Channels** permission."); return;
  }
  const ch = message.channel as TextChannel;
  const everyone = message.guild?.roles.everyone;
  if (!everyone) return;
  await ch.permissionOverwrites.edit(everyone, { SendMessages: null });
  await reply(message, `🔓 ${ch} has been **unlocked**.`);
}
