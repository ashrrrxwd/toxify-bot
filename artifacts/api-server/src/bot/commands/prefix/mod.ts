import { Message, EmbedBuilder, PermissionFlagsBits, TextChannel, GuildMember, ChannelType } from "discord.js";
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

// ── ,nuke ──────────────────────────────────────────────────────────────────

export async function handleNuke(message: Message): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    await reply(message, "you need **Manage Channels** permission."); return;
  }
  const ch = message.channel as TextChannel;
  const pos = ch.position;
  const cloned = await ch.clone({ reason: `Nuke by ${message.author.tag}` });
  await cloned.setPosition(pos).catch(() => null);
  await ch.delete(`Nuke by ${message.author.tag}`).catch(() => null);
  await cloned.send({
    embeds: [new EmbedBuilder().setColor(C.red)
      .setDescription("💥 channel nuked.")
      .setFooter({ text: `by ${message.author.tag}` }).setTimestamp()],
  }).catch(() => null);
}

// ── ,hide / ,unhide ────────────────────────────────────────────────────────

export async function handleHide(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    await reply(message, "you need **Manage Channels** permission."); return;
  }
  const ch = (message.mentions.channels.first() as TextChannel | undefined) ?? (message.channel as TextChannel);
  const everyone = message.guild?.roles.everyone;
  if (!everyone) return;
  await ch.permissionOverwrites.edit(everyone, { ViewChannel: false });
  await reply(message, `${ch} is now **hidden** from @everyone.`);
}

export async function handleUnhide(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    await reply(message, "you need **Manage Channels** permission."); return;
  }
  const ch = (message.mentions.channels.first() as TextChannel | undefined) ?? (message.channel as TextChannel);
  const everyone = message.guild?.roles.everyone;
  if (!everyone) return;
  await ch.permissionOverwrites.edit(everyone, { ViewChannel: null });
  await reply(message, `${ch} is now **visible** to @everyone.`);
}

// ── ,imute / ,iunmute ──────────────────────────────────────────────────────

export async function handleImute(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageMessages)) {
    await reply(message, "you need **Manage Messages** permission."); return;
  }
  const target = message.mentions.members?.first();
  if (!target) { await reply(message, "usage: `,imute @user`"); return; }
  const ch = message.channel as TextChannel;
  await ch.permissionOverwrites.edit(target.id, { AttachFiles: false, EmbedLinks: false });
  await reply(message, { embeds: [modEmbed(C.yellow, target.user, "image-muted in this channel", "no reason provided", message.author.tag)] });
}

export async function handleIunmute(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageMessages)) {
    await reply(message, "you need **Manage Messages** permission."); return;
  }
  const target = message.mentions.members?.first();
  if (!target) { await reply(message, "usage: `,iunmute @user`"); return; }
  const ch = message.channel as TextChannel;
  await ch.permissionOverwrites.edit(target.id, { AttachFiles: null, EmbedLinks: null });
  await reply(message, `image-unmuted **${target.user.tag}** in ${ch}.`);
}

// ── voice actions ──────────────────────────────────────────────────────────

async function fetchMember(message: Message): Promise<GuildMember | null> {
  const user = message.mentions.users.first();
  if (!user) return null;
  return message.guild?.members.fetch(user.id).catch(() => null) ?? null;
}

export async function handleVcmute(message: Message): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.MuteMembers)) {
    await reply(message, "you need **Mute Members** permission."); return;
  }
  const m = await fetchMember(message);
  if (!m) { await reply(message, "usage: `,vcmute @user`"); return; }
  if (!m.voice.channel) { await reply(message, "that user is not in a voice channel."); return; }
  await m.voice.setMute(true, `VC mute by ${message.author.tag}`);
  await reply(message, { embeds: [modEmbed(C.yellow, m.user, "voice muted", "no reason provided", message.author.tag)] });
}

export async function handleVcunmute(message: Message): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.MuteMembers)) {
    await reply(message, "you need **Mute Members** permission."); return;
  }
  const m = await fetchMember(message);
  if (!m) { await reply(message, "usage: `,vcunmute @user`"); return; }
  if (!m.voice.channel) { await reply(message, "that user is not in a voice channel."); return; }
  await m.voice.setMute(false, `VC unmute by ${message.author.tag}`);
  await reply(message, `voice-unmuted **${m.user.tag}**.`);
}

export async function handleVcdeafen(message: Message): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.DeafenMembers)) {
    await reply(message, "you need **Deafen Members** permission."); return;
  }
  const m = await fetchMember(message);
  if (!m) { await reply(message, "usage: `,vcdeafen @user`"); return; }
  if (!m.voice.channel) { await reply(message, "that user is not in a voice channel."); return; }
  await m.voice.setDeaf(true, `VC deafen by ${message.author.tag}`);
  await reply(message, { embeds: [modEmbed(C.yellow, m.user, "voice deafened", "no reason provided", message.author.tag)] });
}

export async function handleVcundeafen(message: Message): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.DeafenMembers)) {
    await reply(message, "you need **Deafen Members** permission."); return;
  }
  const m = await fetchMember(message);
  if (!m) { await reply(message, "usage: `,vcundeafen @user`"); return; }
  if (!m.voice.channel) { await reply(message, "that user is not in a voice channel."); return; }
  await m.voice.setDeaf(false, `VC undeafen by ${message.author.tag}`);
  await reply(message, `voice-undeafened **${m.user.tag}**.`);
}

export async function handleVckick(message: Message): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.MoveMembers)) {
    await reply(message, "you need **Move Members** permission."); return;
  }
  const m = await fetchMember(message);
  if (!m) { await reply(message, "usage: `,vckick @user`"); return; }
  if (!m.voice.channel) { await reply(message, "that user is not in a voice channel."); return; }
  await m.voice.disconnect(`VC kick by ${message.author.tag}`);
  await reply(message, `disconnected **${m.user.tag}** from voice.`);
}

// ── ,strip ─────────────────────────────────────────────────────────────────

export async function handleStrip(message: Message): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageRoles)) {
    await reply(message, "you need **Manage Roles** permission."); return;
  }
  const target = message.mentions.members?.first();
  if (!target) { await reply(message, "usage: `,strip @user`"); return; }
  if (!target.manageable) { await reply(message, "i cannot manage that user's roles."); return; }
  const toRemove = target.roles.cache.filter((r) => !r.managed && r.id !== message.guild?.roles.everyone.id);
  if (toRemove.size === 0) { await reply(message, `**${target.user.tag}** has no removable roles.`); return; }
  await target.roles.remove(toRemove, `Strip by ${message.author.tag}`);
  await reply(message, {
    embeds: [modEmbed(C.orange, target.user, `stripped **${toRemove.size}** role${toRemove.size !== 1 ? "s" : ""}`, "no reason provided", message.author.tag)],
  });
}

// ── ,roleall / ,unroleall ──────────────────────────────────────────────────

export async function handleRoleall(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageRoles)) {
    await reply(message, "you need **Manage Roles** permission."); return;
  }
  const role = message.mentions.roles.first();
  if (!role) { await reply(message, "usage: `,roleall @role`"); return; }
  if (role.managed) { await reply(message, "cannot assign managed/bot roles."); return; }
  const status = await reply(message, `adding **${role.name}** to all members…`);
  const members = await message.guild!.members.fetch();
  let count = 0;
  for (const [, m] of members) {
    if (m.user.bot || m.roles.cache.has(role.id) || !m.manageable) continue;
    await m.roles.add(role, `Roleall by ${message.author.tag}`).catch(() => null);
    count++;
  }
  await (status as any)?.edit?.(`added **${role.name}** to **${count}** member${count !== 1 ? "s" : ""}.`).catch(() => null);
}

export async function handleUnroleall(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageRoles)) {
    await reply(message, "you need **Manage Roles** permission."); return;
  }
  const role = message.mentions.roles.first();
  if (!role) { await reply(message, "usage: `,unroleall @role`"); return; }
  if (role.managed) { await reply(message, "cannot remove managed/bot roles."); return; }
  const status = await reply(message, `removing **${role.name}** from all members…`);
  const members = await message.guild!.members.fetch();
  let count = 0;
  for (const [, m] of members) {
    if (!m.roles.cache.has(role.id) || !m.manageable) continue;
    await m.roles.remove(role, `Unroleall by ${message.author.tag}`).catch(() => null);
    count++;
  }
  await (status as any)?.edit?.(`removed **${role.name}** from **${count}** member${count !== 1 ? "s" : ""}.`).catch(() => null);
}

// ── ,banlist ───────────────────────────────────────────────────────────────

export async function handleLockdown(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    await reply(message, "you need **Manage Channels** permission."); return;
  }
  if (!message.guild) return;
  const reason = args.join(" ") || "server lockdown";
  const everyone = message.guild.roles.everyone;

  const textChannels = message.guild.channels.cache.filter(
    (c) => c.type === 0 && c.permissionsFor(everyone)?.has(PermissionFlagsBits.SendMessages) !== false,
  );

  const pending = await reply(message, `🔒 locking **${textChannels.size}** channel${textChannels.size !== 1 ? "s" : ""}…`);
  let done = 0;
  for (const [, ch] of textChannels) {
    await (ch as TextChannel).permissionOverwrites.edit(everyone, { SendMessages: false }, { reason }).catch(() => null);
    done++;
  }
  await (pending as any)?.edit?.(`🔒 **lockdown active** — locked **${done}** channel${done !== 1 ? "s" : ""}. Use \`,unlockdown\` to restore.`).catch(() => null);
}

export async function handleUnlockdown(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    await reply(message, "you need **Manage Channels** permission."); return;
  }
  if (!message.guild) return;
  const reason = args.join(" ") || "lockdown lifted";
  const everyone = message.guild.roles.everyone;

  const lockedChannels = message.guild.channels.cache.filter(
    (c) => c.type === 0 && c.permissionsFor(everyone)?.has(PermissionFlagsBits.SendMessages) === false,
  );

  const pending = await reply(message, `🔓 unlocking **${lockedChannels.size}** channel${lockedChannels.size !== 1 ? "s" : ""}…`);
  let done = 0;
  for (const [, ch] of lockedChannels) {
    await (ch as TextChannel).permissionOverwrites.edit(everyone, { SendMessages: null }, { reason }).catch(() => null);
    done++;
  }
  await (pending as any)?.edit?.(`🔓 **lockdown lifted** — unlocked **${done}** channel${done !== 1 ? "s" : ""}.`).catch(() => null);
}

export async function handleBanlist(message: Message): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.BanMembers)) {
    await reply(message, "you need **Ban Members** permission."); return;
  }
  const bans = await message.guild!.bans.fetch();
  if (bans.size === 0) { await reply(message, "no bans on record."); return; }
  const lines = [...bans.values()].slice(0, 30).map((b, i) =>
    `\`${i + 1}\` **${b.user.tag}** (\`${b.user.id}\`)${b.reason ? ` — ${b.reason}` : ""}`,
  );
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.red)
      .setTitle(`ban list — ${message.guild!.name}`)
      .setDescription(lines.join("\n"))
      .setFooter({ text: `${bans.size} total ban${bans.size !== 1 ? "s" : ""}${bans.size > 30 ? " (showing first 30)" : ""}` })
      .setTimestamp()],
  });
}
