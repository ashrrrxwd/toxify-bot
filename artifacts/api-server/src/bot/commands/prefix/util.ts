import { Message, EmbedBuilder, PermissionFlagsBits, TextChannel } from "discord.js";
import { getGuildSettings, setGuildSettings, getSnipe, clearSnipe } from "../../store.js";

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
    const ch = message.mentions.channels.first() as TextChannel | undefined;
    if (!ch) { await reply(message, "usage: `,setup welcome #channel [message]`"); return; }
    const msg = args.slice(2).join(" ") || "Welcome {user} to {server}!";
    setGuildSettings(message.guildId, { welcomeChannelId: ch.id, welcomeMessage: msg });
    await reply(message, `welcome channel set to ${ch}.`);
  } else if (sub === "goodbye") {
    const ch = message.mentions.channels.first() as TextChannel | undefined;
    if (!ch) { await reply(message, "usage: `,setup goodbye #channel [message]`"); return; }
    const msg = args.slice(2).join(" ") || "Goodbye {user}!";
    setGuildSettings(message.guildId, { goodbyeChannelId: ch.id, goodbyeMessage: msg });
    await reply(message, `goodbye channel set to ${ch}.`);
  } else if (sub === "autorole") {
    const role = message.mentions.roles.first();
    if (!role) { await reply(message, "usage: `,setup autorole @role`"); return; }
    setGuildSettings(message.guildId, { autoRoleId: role.id });
    await reply(message, `autorole set to ${role}.`);
  } else if (sub === "modlog") {
    const ch = message.mentions.channels.first() as TextChannel | undefined;
    if (!ch) { await reply(message, "usage: `,setup modlog #channel`"); return; }
    setGuildSettings(message.guildId, { modLogChannelId: ch.id });
    await reply(message, `mod log set to ${ch}.`);
  } else if (sub === "vanity") {
    const code = args[1];
    const role = message.mentions.roles.first();
    if (!code || !role) { await reply(message, "usage: `,setup vanity <code> @role`"); return; }
    setGuildSettings(message.guildId, { vanityUrl: code, vanityRoleId: role.id });
    await reply(message, `vanity role set — code: \`${code}\` → ${role}.`);
  } else if (sub === "voicemaster") {
    const ch = message.mentions.channels.first();
    if (!ch) { await reply(message, "usage: `,setup voicemaster #channel`\nor use `,voicemaster setup` to auto-create everything."); return; }
    setGuildSettings(message.guildId, { voicemasterChannelId: ch.id });
    await reply(message, `voicemaster join channel set to ${ch}.`);
  } else if (sub === "prefix") {
    const p = args[1];
    if (!p || p.length > 3) { await reply(message, "usage: `,setup prefix <character>`  (max 3 chars)"); return; }
    setGuildSettings(message.guildId, { prefix: p });
    await reply(message, `prefix changed to \`${p}\`.`);
  } else if (sub === "levelup") {
    const ch = message.mentions.channels.first() as TextChannel | undefined;
    if (!ch) { await reply(message, "usage: `,setup levelup #channel`"); return; }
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
