import { Message, EmbedBuilder, PermissionFlagsBits, TextChannel } from "discord.js";
import { addWarning, getWarnings, removeWarning, clearWarnings } from "../../store.js";
import { randomUUID } from "crypto";

const C = {
  main:    0x2b2d31,
  red:     0xc0392b,
  orange:  0xe67e22,
  yellow:  0xf0b132,
  green:   0x27ae60,
  blue:    0x3b82f6,
  grey:    0x4e5058,
};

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

function modEmbed(color: number, target: { tag: string; displayAvatarURL?: () => string }, action: string, reason: string, mod: string, extra?: Record<string, string>): EmbedBuilder {
  const e = new EmbedBuilder().setColor(color)
    .setAuthor({ name: target.tag, iconURL: target.displayAvatarURL?.() ?? undefined })
    .setDescription(action)
    .addFields({ name: "reason", value: reason });
  if (extra) for (const [k, v] of Object.entries(extra)) e.addFields({ name: k, value: v, inline: true });
  return e.setFooter({ text: `moderator: ${mod}` }).setTimestamp();
}

export async function handleBan(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.BanMembers)) {
    await reply(message, "you need **Ban Members** permission."); return;
  }
  const target = message.mentions.users.first();
  if (!target) { await reply(message, "usage: `,ban @user [reason]`"); return; }
  const reason = args.slice(1).join(" ") || "no reason provided";
  const m = await message.guild?.members.fetch(target.id).catch(() => null);
  if (m && !m.bannable) { await reply(message, "i cannot ban that user."); return; }
  await message.guild?.members.ban(target.id, { reason: `${message.author.tag}: ${reason}` });
  await reply(message, { embeds: [modEmbed(C.red, target, "banned from the server", reason, message.author.tag)] });
}

export async function handleKick(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.KickMembers)) {
    await reply(message, "you need **Kick Members** permission."); return;
  }
  const target = message.mentions.users.first();
  if (!target) { await reply(message, "usage: `,kick @user [reason]`"); return; }
  const reason = args.slice(1).join(" ") || "no reason provided";
  const m = await message.guild?.members.fetch(target.id).catch(() => null);
  if (!m) { await reply(message, "user not found in this server."); return; }
  if (!m.kickable) { await reply(message, "i cannot kick that user."); return; }
  await m.kick(`${message.author.tag}: ${reason}`);
  await reply(message, { embeds: [modEmbed(C.orange, target, "kicked from the server", reason, message.author.tag)] });
}

export async function handleMute(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ModerateMembers)) {
    await reply(message, "you need **Moderate Members** permission."); return;
  }
  const target = message.mentions.users.first();
  const durStr = args[1];
  if (!target || !durStr) { await reply(message, "usage: `,mute @user <duration> [reason]`  e.g. `,mute @user 10m spamming`"); return; }
  const ms = parseDuration(durStr);
  if (!ms || ms > 2419200000) { await reply(message, "invalid duration. use `10m`, `1h`, `7d` (max 28d)."); return; }
  const m = await message.guild?.members.fetch(target.id).catch(() => null);
  if (!m) { await reply(message, "user not found."); return; }
  const reason = args.slice(2).join(" ") || "no reason provided";
  await m.timeout(ms, `${message.author.tag}: ${reason}`);
  await reply(message, { embeds: [modEmbed(C.yellow, target, `muted for ${durStr}`, reason, message.author.tag)] });
}

export async function handleUnmute(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ModerateMembers)) {
    await reply(message, "you need **Moderate Members** permission."); return;
  }
  const target = message.mentions.users.first();
  if (!target) { await reply(message, "usage: `,unmute @user`"); return; }
  const m = await message.guild?.members.fetch(target.id).catch(() => null);
  if (!m) { await reply(message, "user not found."); return; }
  await m.timeout(null);
  await reply(message, `unmuted **${target.tag}**.`);
}

export async function handleWarn(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ModerateMembers)) {
    await reply(message, "you need **Moderate Members** permission."); return;
  }
  const target = message.mentions.users.first();
  if (!target) { await reply(message, "usage: `,warn @user <reason>`"); return; }
  const reason = args.slice(1).join(" ") || "no reason provided";
  if (!message.guildId) return;
  addWarning({ id: randomUUID(), userId: target.id, guildId: message.guildId, moderatorId: message.author.id, reason, createdAt: new Date() });
  const total = getWarnings(target.id, message.guildId).length;
  await reply(message, { embeds: [modEmbed(C.yellow, target, `warned  •  ${total} total warning${total !== 1 ? "s" : ""}`, reason, message.author.tag)] });
}

export async function handleWarnings(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ModerateMembers)) {
    await reply(message, "you need **Moderate Members** permission."); return;
  }
  const sub = args[0]?.toLowerCase();
  if (!message.guildId) return;

  if (!sub || sub === "list") {
    const target = message.mentions.users.first();
    if (!target) { await reply(message, "usage: `,warnings @user`"); return; }
    const warns = getWarnings(target.id, message.guildId);
    const embed = new EmbedBuilder().setColor(C.main)
      .setAuthor({ name: `warnings — ${target.tag}`, iconURL: target.displayAvatarURL() })
      .setDescription(
        warns.length === 0
          ? "no warnings on record."
          : warns.map((w, i) => `\`${i + 1}\` **${w.reason}**\n— <@${w.moderatorId}> • ${w.createdAt.toLocaleDateString()}  •  id: \`${w.id.slice(0, 8)}\``).join("\n\n")
      )
      .setFooter({ text: `${warns.length} warning${warns.length !== 1 ? "s" : ""}` });
    await reply(message, { embeds: [embed] });
  } else if (sub === "remove" || sub === "rm") {
    const target = message.mentions.users.first();
    const warnId = args[2];
    if (!target || !warnId) { await reply(message, "usage: `,warnings remove @user <id>`"); return; }
    const removed = removeWarning(target.id, message.guildId, warnId);
    await reply(message, removed ? `removed warning \`${warnId}\` from ${target.tag}.` : "warning not found.");
  } else if (sub === "clear") {
    const target = message.mentions.users.first();
    if (!target) { await reply(message, "usage: `,warnings clear @user`"); return; }
    const count = clearWarnings(target.id, message.guildId);
    await reply(message, `cleared **${count}** warning${count !== 1 ? "s" : ""} from ${target.tag}.`);
  }
}

export async function handlePurge(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageMessages)) {
    await reply(message, "you need **Manage Messages** permission."); return;
  }
  const amount = parseInt(args[0]);
  if (isNaN(amount) || amount < 1 || amount > 100) { await reply(message, "usage: `,purge <1-100>`"); return; }
  await message.delete().catch(() => null);
  const ch = message.channel as TextChannel;
  const msgs = await ch.messages.fetch({ limit: amount });
  const filterUser = message.mentions.users.first();
  const toDelete = filterUser ? msgs.filter((m) => m.author.id === filterUser.id) : msgs;
  const deleted = await ch.bulkDelete(toDelete, true);
  const notice = await ch.send(`deleted **${deleted.size}** message${deleted.size !== 1 ? "s" : ""}.`);
  setTimeout(() => notice.delete().catch(() => null), 3000);
}

export async function handleUnban(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.BanMembers)) {
    await reply(message, "you need **Ban Members** permission."); return;
  }
  const userId = args[0];
  if (!userId) { await reply(message, "usage: `,unban <userID>`"); return; }
  try {
    await message.guild?.bans.remove(userId);
    await reply(message, `unbanned \`${userId}\`.`);
  } catch {
    await reply(message, "could not unban that user — they may not be banned.");
  }
}

export async function handleSlowmode(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    await reply(message, "you need **Manage Channels** permission."); return;
  }
  const seconds = parseInt(args[0]);
  if (isNaN(seconds) || seconds < 0 || seconds > 21600) { await reply(message, "usage: `,slowmode <0-21600>`"); return; }
  const ch = message.channel as TextChannel;
  await ch.setRateLimitPerUser(seconds);
  await reply(message, seconds === 0 ? `slowmode **disabled** in ${ch}.` : `slowmode set to **${seconds}s** in ${ch}.`);
}

export async function handleLock(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    await reply(message, "you need **Manage Channels** permission."); return;
  }
  const ch = message.channel as TextChannel;
  const everyone = message.guild?.roles.everyone;
  if (!everyone) return;
  await ch.permissionOverwrites.edit(everyone, { SendMessages: false });
  await reply(message, `${ch} is now **locked**.`);
}

export async function handleUnlock(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    await reply(message, "you need **Manage Channels** permission."); return;
  }
  const ch = message.channel as TextChannel;
  const everyone = message.guild?.roles.everyone;
  if (!everyone) return;
  await ch.permissionOverwrites.edit(everyone, { SendMessages: null });
  await reply(message, `${ch} is now **unlocked**.`);
}

export async function handleSoftban(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.BanMembers)) {
    await reply(message, "you need **Ban Members** permission."); return;
  }
  const target = message.mentions.users.first();
  if (!target) { await reply(message, "usage: `,softban @user [reason]`"); return; }
  const reason = args.slice(1).join(" ") || "no reason provided";
  const m = await message.guild?.members.fetch(target.id).catch(() => null);
  if (m && !m.bannable) { await reply(message, "i cannot ban that user."); return; }
  await message.guild?.members.ban(target.id, { deleteMessageSeconds: 7 * 24 * 3600, reason: `Softban | ${message.author.tag}: ${reason}` });
  await message.guild?.bans.remove(target.id, "Softban unban").catch(() => null);
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.orange)
      .setAuthor({ name: target.tag, iconURL: target.displayAvatarURL() })
      .setDescription("softbanned  •  messages from the last 7 days deleted")
      .addFields({ name: "reason", value: reason })
      .setFooter({ text: `moderator: ${message.author.tag}` }).setTimestamp()]
  });
}

const tempBanTimers = new Map<string, ReturnType<typeof setTimeout>>();

export async function handleTempban(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.BanMembers)) {
    await reply(message, "you need **Ban Members** permission."); return;
  }
  const target = message.mentions.users.first();
  const durStr = args[1];
  if (!target || !durStr) { await reply(message, "usage: `,tempban @user <duration> [reason]`  e.g. `,tempban @user 24h`"); return; }
  const match = durStr.match(/^(\d+)(s|m|h|d)$/i);
  if (!match) { await reply(message, "invalid duration. use `10m`, `1h`, `7d`."); return; }
  const ms = parseInt(match[1]) * ({ s: 1000, m: 60000, h: 3600000, d: 86400000 }[match[2].toLowerCase()] ?? 0);
  const reason = args.slice(2).join(" ") || "no reason provided";
  const m = await message.guild?.members.fetch(target.id).catch(() => null);
  if (m && !m.bannable) { await reply(message, "i cannot ban that user."); return; }
  const guildId = message.guildId!;
  await message.guild?.members.ban(target.id, { reason: `Tempban | ${message.author.tag}: ${reason}` });
  const timerKey = `${guildId}:${target.id}`;
  if (tempBanTimers.has(timerKey)) clearTimeout(tempBanTimers.get(timerKey)!);
  tempBanTimers.set(timerKey, setTimeout(async () => {
    await message.guild?.bans.remove(target.id, "Tempban expired").catch(() => null);
    tempBanTimers.delete(timerKey);
  }, ms));
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.red)
      .setAuthor({ name: target.tag, iconURL: target.displayAvatarURL() })
      .setDescription(`temp-banned for **${durStr}**`)
      .addFields({ name: "reason", value: reason })
      .setFooter({ text: `moderator: ${message.author.tag}` }).setTimestamp()]
  });
}

export async function handleNick(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageNicknames)) {
    await reply(message, "you need **Manage Nicknames** permission."); return;
  }
  const target = message.mentions.members?.first();
  if (!target) { await reply(message, "usage: `,nick @user [nickname]` — omit to reset"); return; }
  const nick = args.slice(1).join(" ") || null;
  if (!target.manageable) { await reply(message, "i can't change that user's nickname."); return; }
  await target.setNickname(nick, `Changed by ${message.author.tag}`);
  await reply(message, nick ? `nickname set to **${nick}** for ${target.user.tag}.` : `nickname reset for ${target.user.tag}.`);
}

export async function handleDehoist(message: Message): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageNicknames)) {
    await reply(message, "you need **Manage Nicknames** permission."); return;
  }
  if (!message.guild) return;
  const hoistChars = /^[!-\/:-@\[-`{-~]/;
  const members = await message.guild.members.fetch();
  let count = 0;
  for (const [, member] of members) {
    if (member.user.bot || !member.manageable) continue;
    const name = member.nickname ?? member.user.displayName;
    if (hoistChars.test(name)) {
      const cleaned = name.replace(/^[!-\/:-@\[-`{-~]+/, "").trim() || member.user.username;
      await member.setNickname(cleaned, "Dehoist").catch(() => null);
      count++;
    }
  }
  await message.reply(`dehoisted **${count}** member${count !== 1 ? "s" : ""}.`).catch(() => null);
}
