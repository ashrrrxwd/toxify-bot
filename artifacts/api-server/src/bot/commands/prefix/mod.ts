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

export async function handleSoftban(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.BanMembers)) {
    await reply(message, "❌ You need **Ban Members** permission."); return;
  }
  const target = message.mentions.users.first();
  if (!target) { await reply(message, "Usage: `,softban @user [reason]`"); return; }
  const reason = args.slice(1).join(" ") || "No reason provided";
  const m = await message.guild?.members.fetch(target.id).catch(() => null);
  if (m && !m.bannable) { await reply(message, "❌ I cannot ban that user."); return; }
  await message.guild?.members.ban(target.id, { deleteMessageSeconds: 7 * 24 * 3600, reason: `Softban | ${message.author.tag}: ${reason}` });
  await message.guild?.bans.remove(target.id, "Softban unban").catch(() => null);
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(0xe67e22).setTitle("🧹 User Softbanned")
      .addFields({ name: "User", value: target.tag, inline: true }, { name: "Moderator", value: message.author.tag, inline: true }, { name: "Reason", value: reason })
      .setDescription("User was banned and immediately unbanned. Their messages from the last 7 days were deleted.").setTimestamp()]
  });
}

const tempBanTimers = new Map<string, ReturnType<typeof setTimeout>>();

export async function handleTempban(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.BanMembers)) {
    await reply(message, "❌ You need **Ban Members** permission."); return;
  }
  const target = message.mentions.users.first();
  const durStr = args[1];
  if (!target || !durStr) { await reply(message, "Usage: `,tempban @user <duration> [reason]`  e.g. `,tempban @user 24h`"); return; }
  const match = durStr.match(/^(\d+)(s|m|h|d)$/i);
  if (!match) { await reply(message, "❌ Invalid duration. Use `10m`, `1h`, `7d`."); return; }
  const ms = parseInt(match[1]) * ({ s: 1000, m: 60000, h: 3600000, d: 86400000 }[match[2].toLowerCase()] ?? 0);
  const reason = args.slice(2).join(" ") || "No reason provided";
  const m = await message.guild?.members.fetch(target.id).catch(() => null);
  if (m && !m.bannable) { await reply(message, "❌ I cannot ban that user."); return; }
  const guildId = message.guildId!;
  await message.guild?.members.ban(target.id, { reason: `Tempban | ${message.author.tag}: ${reason}` });
  const timerKey = `${guildId}:${target.id}`;
  if (tempBanTimers.has(timerKey)) clearTimeout(tempBanTimers.get(timerKey)!);
  tempBanTimers.set(timerKey, setTimeout(async () => {
    await message.guild?.bans.remove(target.id, "Tempban expired").catch(() => null);
    tempBanTimers.delete(timerKey);
  }, ms));
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(0xe74c3c).setTitle("⏱️ User Temp-Banned")
      .addFields({ name: "User", value: target.tag, inline: true }, { name: "Duration", value: durStr, inline: true }, { name: "Reason", value: reason }).setTimestamp()]
  });
}

export async function handleNick(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageNicknames)) {
    await reply(message, "❌ You need **Manage Nicknames** permission."); return;
  }
  const target = message.mentions.members?.first();
  if (!target) { await reply(message, "Usage: `,nick @user [new nickname]` — omit nickname to reset"); return; }
  const nick = args.slice(1).join(" ") || null;
  if (!target.manageable) { await reply(message, "❌ I can't change that user's nickname."); return; }
  await target.setNickname(nick, `Changed by ${message.author.tag}`);
  await reply(message, nick ? `✅ Changed **${target.user.tag}**'s nickname to **${nick}**.` : `✅ Reset **${target.user.tag}**'s nickname.`);
}

export async function handleDehoist(message: Message): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageNicknames)) {
    await reply(message, "❌ You need **Manage Nicknames** permission."); return;
  }
  if (!message.guild) return;
  const hoistChars = /^[!-\/:-@\[-`{-~]/;
  const members = await message.guild.members.fetch();
  let count = 0;
  const statusMsg = await reply(message, "⏳ Dehoisting members...");
  for (const [, member] of members) {
    if (member.user.bot || !member.manageable) continue;
    const name = member.nickname ?? member.user.displayName;
    if (hoistChars.test(name)) {
      const cleaned = name.replace(/^[!-\/:-@\[-`{-~]+/, "").trim() || member.user.username;
      await member.setNickname(cleaned, "Dehoist").catch(() => null);
      count++;
    }
  }
  await message.reply(`✅ Dehoisted **${count}** member(s).`).catch(() => null);
}
