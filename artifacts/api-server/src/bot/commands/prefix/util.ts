import { Message, EmbedBuilder, PermissionFlagsBits, TextChannel, GuildEmoji, ChannelType } from "discord.js";
import { getGuildSettings, setGuildSettings, getSnipe, clearSnipe, getEditSnipe, clearEditSnipe, addReminder, getReminders, deleteReminder } from "../../store.js";
import { resolveChannel } from "../../utils/resolve-channel.js";
import { randomUUID } from "crypto";

const TEXT_CHANNELS = [ChannelType.GuildText, ChannelType.GuildAnnouncement];

const C = { main: 0x2b2d31, blue: 0x3b82f6, purple: 0x6c5ce7, gold: 0xf0b132, grey: 0x4e5058, green: 0x27ae60 };

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

export async function handleUserInfo(message: Message, args: string[]): Promise<void> {
  if (!message.guild) return;
  const target = message.mentions.users.first() ?? message.author;
  const member = await message.guild.members.fetch(target.id).catch(() => null);
  const roles = member?.roles.cache.filter((r) => r.id !== message.guildId).sort((a, b) => b.position - a.position).map((r) => `<@&${r.id}>`).join(" ") || "none";

  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.main)
      .setAuthor({ name: target.tag, iconURL: target.displayAvatarURL({ size: 256 }) })
      .setThumbnail(target.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: "id",       value: target.id,                                                                      inline: true },
        { name: "bot",      value: target.bot ? "yes" : "no",                                                      inline: true },
        { name: "created",  value: `<t:${Math.floor(target.createdTimestamp / 1000)}:R>`,                          inline: true },
        { name: "joined",   value: member ? `<t:${Math.floor((member.joinedTimestamp ?? 0) / 1000)}:R>` : "n/a",  inline: true },
        { name: "nickname", value: member?.nickname ?? "none",                                                     inline: true },
        { name: `roles (${(member?.roles.cache.size ?? 1) - 1})`, value: roles.length > 1024 ? roles.slice(0, 1020) + "…" : roles }
      ).setTimestamp()]
  });
}

export async function handleServerInfo(message: Message): Promise<void> {
  if (!message.guild) return;
  const guild = message.guild;
  const owner = await guild.fetchOwner().catch(() => null);
  const channels = guild.channels.cache;

  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.main)
      .setAuthor({ name: guild.name, iconURL: guild.iconURL({ size: 256 }) ?? undefined })
      .setThumbnail(guild.iconURL({ size: 256 }) ?? null)
      .addFields(
        { name: "id",          value: guild.id,                                                                                  inline: true },
        { name: "owner",       value: owner ? `${owner.user.tag}` : "unknown",                                                  inline: true },
        { name: "created",     value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:R>`,                                     inline: true },
        { name: "members",     value: guild.memberCount.toLocaleString(),                                                        inline: true },
        { name: "channels",    value: `${channels.filter((c) => c.type === 0).size} text  /  ${channels.filter((c) => c.type === 2).size} voice`, inline: true },
        { name: "roles",       value: `${guild.roles.cache.size}`,                                                              inline: true },
        { name: "boosts",      value: `level ${guild.premiumTier}  •  ${guild.premiumSubscriptionCount ?? 0} boosts`,           inline: true },
      ).setTimestamp()]
  });
}

export async function handleAvatar(message: Message, args: string[]): Promise<void> {
  const target = message.mentions.users.first() ?? message.author;
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.main)
      .setAuthor({ name: target.username, iconURL: target.displayAvatarURL({ size: 256 }) })
      .setImage(target.displayAvatarURL({ size: 1024 }))
      .addFields(
        { name: "png",  value: `[link](${target.displayAvatarURL({ size: 1024, extension: "png" })})`,  inline: true },
        { name: "jpg",  value: `[link](${target.displayAvatarURL({ size: 1024, extension: "jpg" })})`,  inline: true },
        { name: "webp", value: `[link](${target.displayAvatarURL({ size: 1024, extension: "webp" })})`, inline: true },
      )]
  });
}

export async function handlePing(message: Message): Promise<void> {
  const start = Date.now();
  const msg = await message.reply("…").catch(() => null);
  if (!msg) return;
  await msg.edit(`**${Date.now() - start}ms** roundtrip  •  **${message.client.ws.ping}ms** ws`);
}

export async function handleClearSnipe(message: Message): Promise<void> {
  const had = clearSnipe(message.channelId);
  await reply(message, had ? "snipe cleared for this channel." : "nothing to clear.");
}

export async function handleSnipe(message: Message): Promise<void> {
  const snipe = getSnipe(message.channelId);
  if (!snipe) { await reply(message, "nothing to snipe in this channel."); return; }
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.grey)
      .setAuthor({ name: snipe.authorTag, iconURL: snipe.authorAvatar })
      .setDescription(snipe.content)
      .setFooter({ text: `deleted ${snipe.deletedAt.toLocaleTimeString()}` })
      .setTimestamp(snipe.deletedAt)]
  });
}

export async function handleRole(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageRoles)) {
    await reply(message, "you need **Manage Roles** permission."); return;
  }
  const sub = args[0]?.toLowerCase();
  const target = message.mentions.members?.first();
  const role = message.mentions.roles.first();
  if (!sub || !target || !role || !["add","remove"].includes(sub)) {
    await reply(message, "usage: `,role add|remove @user @role`"); return;
  }
  if (!role.editable) { await reply(message, "i can't manage that role."); return; }
  try {
    if (sub === "add") {
      await target.roles.add(role);
      await reply(message, `added **${role.name}** to ${target.user.tag}.`);
    } else {
      await target.roles.remove(role);
      await reply(message, `removed **${role.name}** from ${target.user.tag}.`);
    }
  } catch { await reply(message, "failed to modify roles."); }
}

// Quick role toggle by fuzzy name: `,r <user> <role>` — no mentions required.
export async function handleQuickRole(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageRoles)) {
    await reply(message, "you need **Manage Roles** permission."); return;
  }
  if (!message.guild) return;
  if (args.length < 2) { await reply(message, "usage: `,r <user> <role>` — e.g. `,r test mod`"); return; }

  // Resolve member: mention > id > fuzzy name
  let target = message.mentions.members?.first() ?? null;
  let roleArgs = args;
  if (target) {
    roleArgs = args.slice(1);
  } else {
    const userQuery = args[0].toLowerCase();
    roleArgs = args.slice(1);
    const byId = /^\d{17,20}$/.test(args[0]) ? await message.guild.members.fetch(args[0]).catch(() => null) : null;
    if (byId) {
      target = byId;
    } else {
      await message.guild.members.fetch().catch(() => null);
      const matches = message.guild.members.cache.filter(
        (m) => m.user.username.toLowerCase().includes(userQuery) || m.displayName.toLowerCase().includes(userQuery),
      );
      if (matches.size === 0) { await reply(message, `no member found matching **${args[0]}**.`); return; }
      const exact = matches.find((m) => m.user.username.toLowerCase() === userQuery || m.displayName.toLowerCase() === userQuery);
      if (matches.size > 1 && !exact) {
        const list = matches.first(5).map((m) => `\`${m.user.tag}\``).join(", ");
        await reply(message, `multiple members match **${args[0]}**: ${list}${matches.size > 5 ? ", …" : ""}. be more specific.`); return;
      }
      target = exact ?? matches.first()!;
    }
  }
  if (!target) { await reply(message, "couldn't resolve that member."); return; }

  // Resolve role: mention > id > fuzzy name (joined remaining args)
  let role = message.mentions.roles.first() ?? null;
  if (!role) {
    const roleQuery = roleArgs.join(" ").toLowerCase().trim();
    if (!roleQuery) { await reply(message, "specify a role: `,r <user> <role>`"); return; }
    const idMatch = roleQuery.match(/^\d{17,20}$/);
    const byId = idMatch ? message.guild.roles.cache.get(roleQuery) : null;
    if (byId) {
      role = byId;
    } else {
      const matches = message.guild.roles.cache.filter(
        (r) => r.id !== message.guild!.id && r.name.toLowerCase().includes(roleQuery),
      );
      if (matches.size === 0) { await reply(message, `no role found matching **${roleArgs.join(" ")}**.`); return; }
      const exact = matches.find((r) => r.name.toLowerCase() === roleQuery);
      if (matches.size > 1 && !exact) {
        const list = matches.first(5).map((r) => `\`${r.name}\``).join(", ");
        await reply(message, `multiple roles match **${roleArgs.join(" ")}**: ${list}${matches.size > 5 ? ", …" : ""}. be more specific.`); return;
      }
      role = exact ?? matches.first()!;
    }
  }
  if (!role) { await reply(message, "couldn't resolve that role."); return; }
  if (!role.editable) { await reply(message, `i can't manage **${role.name}** — it's above my highest role.`); return; }
  const me = message.guild.members.me;
  if (me && target.id !== message.guild.ownerId && me.roles.highest.comparePositionTo(target.roles.highest) <= 0 && target.id !== me.id) {
    await reply(message, `i can't modify **${target.user.tag}** — their highest role is above (or equal to) mine.`); return;
  }

  try {
    if (target.roles.cache.has(role.id)) {
      await target.roles.remove(role);
      await reply(message, `removed **${role.name}** from ${target.user.tag}.`);
    } else {
      await target.roles.add(role);
      await reply(message, `added **${role.name}** to ${target.user.tag}.`);
    }
  } catch { await reply(message, "failed to modify roles — check my permissions and role position."); }
}

export async function handleSetup(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
    await reply(message, "you need **Manage Server** permission."); return;
  }
  if (!message.guildId) return;
  const settings = getGuildSettings(message.guildId);
  const sub = args[0]?.toLowerCase();

  if (!sub || sub === "view") {
    const cfg = [
      `prefix           ${settings.prefix ?? ","}`,
      `welcome          ${settings.welcomeChannelId ? `<#${settings.welcomeChannelId}>` : "not set"}`,
      `goodbye          ${settings.goodbyeChannelId ? `<#${settings.goodbyeChannelId}>` : "not set"}`,
      `autorole         ${settings.autoRoleId ? `<@&${settings.autoRoleId}>` : "not set"}`,
      `mod log          ${settings.modLogChannelId ? `<#${settings.modLogChannelId}>` : "not set"}`,
      `vanity           ${settings.vanityUrl ? `${settings.vanityUrl} → <@&${settings.vanityRoleId}>` : "not set"}`,
      `level-up         ${settings.levelUpChannelId ? `<#${settings.levelUpChannelId}>` : "not set"}`,
      `voicemaster      ${settings.voicemasterCategoryId ? "configured" : "not set"}`,
    ];
    await reply(message, {
      embeds: [new EmbedBuilder().setColor(C.main)
        .setTitle("server configuration")
        .setDescription(`\`\`\`\n${cfg.join("\n")}\n\`\`\``)
        .setTimestamp()]
    });
    return;
  }

  if (sub === "welcome") {
    const ch = (message.mentions.channels.first() as TextChannel | undefined)
      ?? (resolveChannel(message.guild!, args[1], TEXT_CHANNELS) as TextChannel | undefined);
    if (!ch) { await reply(message, "usage: `,setup welcome #channel [message]`\nyou can also type the channel **name**: `,setup welcome general [message]`"); return; }
    const msg = args.slice(2).join(" ") || "Welcome {user} to {server}!";
    setGuildSettings(message.guildId, { welcomeChannelId: ch.id, welcomeMessage: msg });
    await reply(message, `welcome channel set to ${ch}.`);
  } else if (sub === "goodbye") {
    const ch = (message.mentions.channels.first() as TextChannel | undefined)
      ?? (resolveChannel(message.guild!, args[1], TEXT_CHANNELS) as TextChannel | undefined);
    if (!ch) { await reply(message, "usage: `,setup goodbye #channel [message]`\nyou can also type the channel **name**: `,setup goodbye general [message]`"); return; }
    const msg = args.slice(2).join(" ") || "Goodbye {user}!";
    setGuildSettings(message.guildId, { goodbyeChannelId: ch.id, goodbyeMessage: msg });
    await reply(message, `goodbye channel set to ${ch}.`);
  } else if (sub === "autorole") {
    const role = message.mentions.roles.first();
    if (!role) { await reply(message, "usage: `,setup autorole @role`"); return; }
    const me = message.guild?.members.me;
    if (!me?.permissions.has(PermissionFlagsBits.ManageRoles)) {
      await reply(message, "i don't have the **Manage Roles** permission, so i can't assign roles. give me that permission first."); return;
    }
    if (role.managed) { await reply(message, `**${role.name}** is managed by an integration/bot and can't be assigned manually.`); return; }
    if (me.roles.highest.comparePositionTo(role) <= 0) {
      await reply(message, `**${role.name}** is **higher than (or equal to) my highest role**, so Discord won't let me assign it. Move my role above it in **Server Settings → Roles**, then try again.`); return;
    }
    setGuildSettings(message.guildId, { autoRoleId: role.id });
    await reply(message, `autorole set to ${role} — new members will automatically receive this role.`);
  } else if (sub === "modlog") {
    const ch = (message.mentions.channels.first() as TextChannel | undefined)
      ?? (resolveChannel(message.guild!, args.slice(1).join(" "), TEXT_CHANNELS) as TextChannel | undefined);
    if (!ch) { await reply(message, "usage: `,setup modlog #channel`\nyou can also type the channel **name**: `,setup modlog mod-logs`"); return; }
    setGuildSettings(message.guildId, { modLogChannelId: ch.id });
    await reply(message, `mod log set to ${ch}.`);
  } else if (sub === "vanity") {
    const code = args[1];
    const role = message.mentions.roles.first();
    if (!code || !role) { await reply(message, "usage: `,setup vanity <code> @role`"); return; }
    const clean = code.replace(/https?:\/\//i, "").replace(/discord(?:app)?\.com\/invite\//i, "").replace(/discord\.gg\//i, "").replace(/\//g, "").toLowerCase();
    if (!clean) { await reply(message, "usage: `,setup vanity <code> @role`  (e.g. `,setup vanity myserver @Member`)"); return; }
    setGuildSettings(message.guildId, { vanityUrl: clean, vanityRoleId: role.id });
    await reply(message, `vanity role set — users with \`discord.gg/${clean}\` in their status get ${role}.`);
  } else if (sub === "voicemaster") {
    const ch = message.mentions.channels.first()
      ?? resolveChannel(message.guild!, args.slice(1).join(" "), [ChannelType.GuildVoice]);
    if (!ch) { await reply(message, "usage: `,setup voicemaster <voice channel>`\ntype the voice channel **name** (e.g. `,setup voicemaster Join to Create`), or use `,voicemaster setup` to auto-create everything."); return; }
    if (ch.type !== ChannelType.GuildVoice) { await reply(message, `that isn't a voice channel — the join-to-create channel must be a **voice** channel.`); return; }
    setGuildSettings(message.guildId, { voicemasterChannelId: ch.id });
    await reply(message, `voicemaster join channel set to **${ch.name}**.`);
  } else if (sub === "prefix") {
    const p = args[1];
    if (!p || p.length > 3) { await reply(message, "usage: `,setup prefix <character>`  (max 3 chars)"); return; }
    setGuildSettings(message.guildId, { prefix: p });
    await reply(message, `prefix changed to \`${p}\`.`);
  } else if (sub === "levelup") {
    const ch = (message.mentions.channels.first() as TextChannel | undefined)
      ?? (resolveChannel(message.guild!, args.slice(1).join(" "), TEXT_CHANNELS) as TextChannel | undefined);
    if (!ch) { await reply(message, "usage: `,setup levelup #channel`\nyou can also type the channel **name**: `,setup levelup level-ups`"); return; }
    setGuildSettings(message.guildId, { levelUpChannelId: ch.id });
    await reply(message, `level-up announcements set to ${ch}.`);
  } else {
    await reply(message, `unknown option — run \`,setup view\` to see current config.`);
  }
}

export async function handleEmbed(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageMessages)) {
    await reply(message, "you need **Manage Messages** permission."); return;
  }
  const text = args.join(" ");
  if (!text) { await reply(message, "usage: `,embed <text>`  or  `,embed title | description`"); return; }
  const parts = text.split("|").map((p) => p.trim());
  const embed = new EmbedBuilder().setColor(C.main).setTimestamp();
  if (parts.length >= 2) { embed.setTitle(parts[0]); embed.setDescription(parts[1]); }
  else embed.setDescription(text);
  await (message.channel as TextChannel).send({ embeds: [embed] });
  await message.delete().catch(() => null);
}

export async function handleRoleInfo(message: Message, args: string[]): Promise<void> {
  const role = message.mentions.roles.first() ?? (args[0] ? message.guild?.roles.cache.find((r) => r.name.toLowerCase().includes(args.join(" ").toLowerCase())) : null);
  if (!role) { await reply(message, "usage: `,roleinfo @role`"); return; }
  const hex = role.color ? `#${role.color.toString(16).padStart(6, "0").toUpperCase()}` : "default";
  const perms = role.permissions.toArray().slice(0, 6).map((p) => p.toLowerCase().replace(/_/g, " ")).join(", ");

  await reply(message, {
    embeds: [new EmbedBuilder().setColor(role.color || C.main)
      .setAuthor({ name: role.name })
      .addFields(
        { name: "id",          value: role.id,                                                   inline: true },
        { name: "color",       value: hex,                                                       inline: true },
        { name: "position",    value: `${role.position}`,                                        inline: true },
        { name: "hoisted",     value: role.hoist ? "yes" : "no",                                 inline: true },
        { name: "mentionable", value: role.mentionable ? "yes" : "no",                           inline: true },
        { name: "members",     value: `${role.members.size}`,                                    inline: true },
        { name: "created",     value: `<t:${Math.floor(role.createdTimestamp / 1000)}:R>`,       inline: true },
        { name: "permissions", value: perms || "none" },
      ).setTimestamp()]
  });
}

export async function handleBotInfo(message: Message): Promise<void> {
  const client = message.client;
  const uptime = process.uptime();
  const d = Math.floor(uptime / 86400), h = Math.floor((uptime % 86400) / 3600), m = Math.floor((uptime % 3600) / 60);
  const mem = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1);

  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.main)
      .setAuthor({ name: client.user?.username ?? "bot", iconURL: client.user?.displayAvatarURL() ?? undefined })
      .setThumbnail(client.user?.displayAvatarURL() ?? null)
      .addFields(
        { name: "servers",    value: `${client.guilds.cache.size}`,   inline: true },
        { name: "users",      value: `${client.users.cache.size}`,    inline: true },
        { name: "channels",   value: `${client.channels.cache.size}`, inline: true },
        { name: "uptime",     value: `${d}d ${h}h ${m}m`,            inline: true },
        { name: "memory",     value: `${mem} mb`,                     inline: true },
        { name: "node",       value: process.version,                 inline: true },
      ).setTimestamp()]
  });
}

export async function handleColor(message: Message, args: string[]): Promise<void> {
  const hex = args[0]?.replace("#", "");
  if (!hex || !/^[0-9a-fA-F]{6}$/.test(hex)) { await reply(message, "usage: `,color <hex>`  e.g. `,color ff5733`"); return; }
  const color = parseInt(hex, 16);
  const r = (color >> 16) & 255, g = (color >> 8) & 255, b = color & 255;

  await reply(message, {
    embeds: [new EmbedBuilder().setColor(color)
      .addFields(
        { name: "hex",     value: `#${hex.toUpperCase()}`, inline: true },
        { name: "rgb",     value: `${r}, ${g}, ${b}`,      inline: true },
        { name: "decimal", value: `${color}`,              inline: true },
      ).setImage(`https://singlecolorimage.com/get/${hex}/300x60`).setTimestamp()]
  });
}

export async function handleFirstMessage(message: Message, args: string[]): Promise<void> {
  const ch = (message.mentions.channels.first() ?? message.channel) as TextChannel;
  try {
    const msgs = await ch.messages.fetch({ limit: 1, after: "0" });
    const first = msgs.first();
    if (!first) { await reply(message, "couldn't find the first message."); return; }
    await reply(message, {
      embeds: [new EmbedBuilder().setColor(C.grey)
        .setDescription(`[jump to first message](${first.url})`)
        .addFields(
          { name: "author",  value: `${first.author}`,                                         inline: true },
          { name: "channel", value: `${ch}`,                                                   inline: true },
          { name: "sent",    value: `<t:${Math.floor(first.createdTimestamp / 1000)}:R>`,      inline: true },
        ).setTimestamp()]
    });
  } catch { await reply(message, "couldn't access that channel."); }
}

export async function handlePoll(message: Message, args: string[]): Promise<void> {
  const text = args.join(" ");
  if (!text) { await reply(message, "usage: `,poll <question>`  or  `,poll question | option1 | option2`"); return; }
  const parts = text.split("|").map((p) => p.trim());
  const question = parts[0];
  const options = parts.slice(1);
  const NUMBER_EMOJIS = ["1️⃣","2️⃣","3️⃣","4️⃣","5️⃣","6️⃣","7️⃣","8️⃣","9️⃣","🔟"];
  let embed: EmbedBuilder;

  if (options.length >= 2) {
    const desc = options.map((o, i) => `${NUMBER_EMOJIS[i]}  ${o}`).join("\n");
    embed = new EmbedBuilder().setColor(C.blue)
      .setDescription(`**${question}**\n\n${desc}`)
      .setFooter({ text: `poll by ${message.author.displayName}` }).setTimestamp();
  } else {
    embed = new EmbedBuilder().setColor(C.blue)
      .setDescription(`**${question}**`)
      .setFooter({ text: `poll by ${message.author.displayName}` }).setTimestamp();
  }

  await message.delete().catch(() => null);
  const poll = await (message.channel as TextChannel).send({ embeds: [embed] });

  if (options.length >= 2) {
    for (let i = 0; i < Math.min(options.length, 10); i++) await poll.react(NUMBER_EMOJIS[i]).catch(() => null);
  } else {
    await poll.react("👍").catch(() => null);
    await poll.react("👎").catch(() => null);
    await poll.react("🤷").catch(() => null);
  }
}

// ── ,es (edit snipe) ───────────────────────────────────────────────────────

export async function handleEditSnipe(message: Message): Promise<void> {
  const snipe = getEditSnipe(message.channelId);
  if (!snipe) { await reply(message, "nothing to edit-snipe in this channel."); return; }
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(0x3b82f6)
      .setAuthor({ name: snipe.authorTag, iconURL: snipe.authorAvatar })
      .addFields(
        { name: "before", value: snipe.before.slice(0, 1024) },
        { name: "after",  value: snipe.after.slice(0, 1024)  },
      )
      .setFooter({ text: `edited ${snipe.editedAt.toLocaleTimeString()}` })
      .setTimestamp(snipe.editedAt)],
  });
}

export async function handleClearEditSnipe(message: Message): Promise<void> {
  const had = clearEditSnipe(message.channelId);
  await reply(message, had ? "edit snipe cleared." : "nothing to clear.");
}

// ── ,steal ─────────────────────────────────────────────────────────────────

export async function handleSteal(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageEmojisAndStickers)) {
    await reply(message, "you need **Manage Emojis** permission."); return;
  }
  if (!message.guild) return;
  const raw = args[0];
  if (!raw) { await reply(message, "usage: `,steal <emoji> [name]`"); return; }

  // Custom emoji: <:name:id> or <a:name:id>
  const match = raw.match(/^<(a?):([^:]+):(\d+)>$/);
  if (!match) { await reply(message, "please provide a custom emoji (not a default unicode one)."); return; }

  const animated = match[1] === "a";
  const emojiName = args[1] ?? match[2];
  const emojiId = match[3];
  const url = `https://cdn.discordapp.com/emojis/${emojiId}.${animated ? "gif" : "png"}`;

  try {
    const created = await message.guild.emojis.create({ attachment: url, name: emojiName });
    await reply(message, {
      embeds: [new EmbedBuilder().setColor(0x27ae60)
        .setDescription(`${created} stolen as \`:${created.name}:\``)
        .setThumbnail(created.imageURL())
        .setTimestamp()],
    });
  } catch (err: any) {
    await reply(message, `failed to steal emoji — ${err?.message ?? "unknown error"}`);
  }
}

// ── ,calc ──────────────────────────────────────────────────────────────────

export async function handleCalc(message: Message, args: string[]): Promise<void> {
  const expr = args.join(" ");
  if (!expr) { await reply(message, "usage: `,calc <expression>`"); return; }
  // Safe evaluation: only allow numbers and operators
  if (!/^[\d\s+\-*/%.()^]+$/.test(expr)) {
    await reply(message, "invalid expression — only numbers and `+ - * / % . ( )` allowed."); return;
  }
  try {
    // Replace ^ with ** for exponentiation
    const safe = expr.replace(/\^/g, "**");
    // eslint-disable-next-line no-new-func
    const result = new Function(`"use strict"; return (${safe})`)();
    if (typeof result !== "number" || !isFinite(result)) throw new Error("NaN");
    await reply(message, {
      embeds: [new EmbedBuilder().setColor(0x2b2d31)
        .addFields(
          { name: "expression", value: `\`${expr}\``, inline: true },
          { name: "result",     value: `\`${result}\``, inline: true },
        ).setTimestamp()],
    });
  } catch {
    await reply(message, "invalid expression.");
  }
}

// ── ,rolecolor ─────────────────────────────────────────────────────────────

export async function handleRolecolor(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageRoles)) {
    await reply(message, "you need **Manage Roles** permission."); return;
  }
  const role = message.mentions.roles.first();
  const hex = args.find((a) => /^#?[0-9a-fA-F]{6}$/.test(a));
  if (!role || !hex) { await reply(message, "usage: `,rolecolor @role #RRGGBB`"); return; }
  if (role.managed) { await reply(message, "cannot edit managed roles."); return; }
  const color = parseInt(hex.replace("#", ""), 16);
  await role.setColor(color, `Color changed by ${message.author.tag}`);
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(color)
      .setDescription(`**${role.name}** color set to \`#${color.toString(16).padStart(6, "0").toUpperCase()}\``)
      .setTimestamp()],
  });
}

// ── ,remind ────────────────────────────────────────────────────────────────

function parseDurationMs(str: string): number | null {
  const match = str.match(/^(\d+)(s|m|h|d)$/i);
  if (!match) return null;
  const n = parseInt(match[1]);
  const unit = match[2].toLowerCase();
  return n * ({ s: 1000, m: 60000, h: 3600000, d: 86400000 }[unit] ?? 0);
}

export async function handleRemind(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const durStr = args[0];
  const text = args.slice(1).join(" ");
  if (!durStr || !text) { await reply(message, "usage: `,remind <duration> <message>`  e.g. `,remind 1h go to gym`"); return; }
  const ms = parseDurationMs(durStr);
  if (!ms || ms < 5000 || ms > 30 * 24 * 3600000) { await reply(message, "invalid duration — use `30s`–`30d`."); return; }

  const id = randomUUID().slice(0, 8);
  addReminder({ id, userId: message.author.id, channelId: message.channelId, guildId: message.guildId, message: text, remindAt: Date.now() + ms });
  const ts = Math.floor((Date.now() + ms) / 1000);
  await reply(message, `I'll remind you <t:${ts}:R> — \`${text}\`  (\`id: ${id}\`)`);
}

export async function handleReminders(message: Message): Promise<void> {
  if (!message.guildId) return;
  const list = getReminders(message.author.id, message.guildId);
  if (!list.length) { await reply(message, "you have no active reminders."); return; }
  const lines = list.map((r) => `\`${r.id}\`  <t:${Math.floor(r.remindAt / 1000)}:R>  —  ${r.message}`);
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(0x3b82f6).setTitle("your reminders").setDescription(lines.join("\n")).setTimestamp()],
  });
}

export async function handleDelReminder(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const id = args[0];
  if (!id) { await reply(message, "usage: `,delreminder <id>`"); return; }
  const deleted = deleteReminder(id, message.author.id);
  await reply(message, deleted ? `reminder \`${id}\` deleted.` : "reminder not found or doesn't belong to you.");
}
