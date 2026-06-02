import { Message, EmbedBuilder, PermissionFlagsBits, TextChannel } from "discord.js";
import { getGuildSettings, setGuildSettings, getSnipe } from "../../store.js";

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

export async function handleUserInfo(message: Message, args: string[]): Promise<void> {
  if (!message.guild) return;
  const target = message.mentions.users.first() ?? message.author;
  const member = await message.guild.members.fetch(target.id).catch(() => null);
  const roles = member?.roles.cache.filter((r) => r.id !== message.guildId).map((r) => `<@&${r.id}>`).join(", ") || "None";

  const embed = new EmbedBuilder().setColor(0x3498db).setTitle(`👤 ${target.tag}`)
    .setThumbnail(target.displayAvatarURL({ size: 256 }))
    .addFields(
      { name: "ID", value: target.id, inline: true },
      { name: "Bot", value: target.bot ? "Yes" : "No", inline: true },
      { name: "Created", value: `<t:${Math.floor(target.createdTimestamp / 1000)}:R>`, inline: true },
      { name: "Joined", value: member ? `<t:${Math.floor((member.joinedTimestamp ?? 0) / 1000)}:R>` : "N/A", inline: true },
      { name: "Nickname", value: member?.nickname ?? "None", inline: true },
      { name: `Roles (${(member?.roles.cache.size ?? 1) - 1})`, value: roles.length > 1024 ? roles.slice(0, 1020) + "..." : roles }
    ).setTimestamp();
  await reply(message, { embeds: [embed] });
}

export async function handleServerInfo(message: Message): Promise<void> {
  if (!message.guild) return;
  const guild = message.guild;
  const owner = await guild.fetchOwner().catch(() => null);
  const channels = guild.channels.cache;
  const embed = new EmbedBuilder().setColor(0x9b59b6).setTitle(guild.name)
    .setThumbnail(guild.iconURL({ size: 256 }) ?? null)
    .addFields(
      { name: "Owner", value: owner ? `${owner.user.tag}` : "Unknown", inline: true },
      { name: "ID", value: guild.id, inline: true },
      { name: "Created", value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:R>`, inline: true },
      { name: "Members", value: `${guild.memberCount.toLocaleString()}`, inline: true },
      { name: "Channels", value: `${channels.filter((c) => c.type === 0).size} text / ${channels.filter((c) => c.type === 2).size} voice`, inline: true },
      { name: "Roles", value: `${guild.roles.cache.size}`, inline: true },
      { name: "Boost Level", value: `Level ${guild.premiumTier} (${guild.premiumSubscriptionCount ?? 0} boosts)`, inline: true }
    ).setTimestamp();
  await reply(message, { embeds: [embed] });
}

export async function handleAvatar(message: Message, args: string[]): Promise<void> {
  const target = message.mentions.users.first() ?? message.author;
  const embed = new EmbedBuilder().setColor(0x3498db).setTitle(`🖼️ ${target.username}'s Avatar`).setImage(target.displayAvatarURL({ size: 1024 }))
    .addFields(
      { name: "PNG", value: `[Link](${target.displayAvatarURL({ size: 1024, extension: "png" })})`, inline: true },
      { name: "JPG", value: `[Link](${target.displayAvatarURL({ size: 1024, extension: "jpg" })})`, inline: true },
      { name: "WEBP", value: `[Link](${target.displayAvatarURL({ size: 1024, extension: "webp" })})`, inline: true }
    );
  await reply(message, { embeds: [embed] });
}

export async function handlePing(message: Message): Promise<void> {
  const start = Date.now();
  const msg = await message.reply("Pinging...").catch(() => null);
  if (!msg) return;
  await msg.edit(`🏓 **Pong!** Latency: **${Date.now() - start}ms** | WS: **${message.client.ws.ping}ms**`);
}

export async function handleSnipe(message: Message): Promise<void> {
  const snipe = getSnipe(message.channelId);
  if (!snipe) { await reply(message, "Nothing to snipe — no recently deleted messages here."); return; }
  const embed = new EmbedBuilder().setColor(0x2c2f33)
    .setAuthor({ name: snipe.authorTag, iconURL: snipe.authorAvatar })
    .setDescription(snipe.content)
    .setFooter({ text: `Deleted at ${snipe.deletedAt.toLocaleTimeString()}` })
    .setTimestamp(snipe.deletedAt);
  await reply(message, { embeds: [embed] });
}

export async function handleRole(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageRoles)) {
    await reply(message, "❌ You need **Manage Roles** permission."); return;
  }
  const sub = args[0]?.toLowerCase();
  const target = message.mentions.users.first();
  const role = message.mentions.roles.first();
  if (!sub || !target || !role) { await reply(message, "Usage: `,role add @user @role` or `,role remove @user @role`"); return; }
  const member = await message.guild?.members.fetch(target.id).catch(() => null);
  if (!member) { await reply(message, "❌ User not found."); return; }
  if (sub === "add") {
    await member.roles.add(role.id);
    await reply(message, `✅ Added <@&${role.id}> to ${target.username}.`);
  } else if (sub === "remove" || sub === "rm") {
    await member.roles.remove(role.id);
    await reply(message, `✅ Removed <@&${role.id}> from ${target.username}.`);
  } else {
    await reply(message, "Usage: `,role add @user @role` or `,role remove @user @role`");
  }
}

export async function handleSetup(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
    await reply(message, "❌ You need **Manage Server** permission."); return;
  }
  if (!message.guildId) return;
  const sub = args[0]?.toLowerCase();

  const p = getGuildSettings(message.guildId).prefix;

  if (!sub) {
    const embed = new EmbedBuilder().setColor(0x3498db).setTitle("⚙️ Setup — Subcommands")
      .setDescription(`Use \`${p}setup <subcommand>\` to configure the bot.\nRun \`${p}setup view\` to see current settings.`)
      .addFields(
        { name: `${p}setup voicemaster #channel`, value: "🎤 Enable join-to-create voice channels", inline: false },
        { name: `${p}setup welcome #channel [message]`, value: "👋 Set welcome channel and message", inline: false },
        { name: `${p}setup goodbye #channel [message]`, value: "👋 Set goodbye channel and message", inline: false },
        { name: `${p}setup autorole @role`, value: "🎭 Auto-assign a role when someone joins", inline: false },
        { name: `${p}setup modlog #channel`, value: "📋 Set mod log channel", inline: false },
        { name: `${p}setup vanity <code> @role`, value: "✨ Reward a role for having your invite in their status", inline: false },
        { name: `${p}setup levelup #channel`, value: "⭐ Set where level-up announcements go", inline: false },
        { name: `${p}setup prefix <character>`, value: "🔧 Change the bot prefix (e.g. `,` `.` `!`)", inline: false },
        { name: `${p}setup view`, value: "👁️ Show all current settings", inline: false },
      ).setTimestamp();
    await reply(message, { embeds: [embed] }); return;
  }

  if (sub === "view") {
    const s = getGuildSettings(message.guildId);
    const embed = new EmbedBuilder().setColor(0x3498db).setTitle("⚙️ Bot Configuration")
      .addFields(
        { name: "Prefix", value: `\`${s.prefix}\``, inline: true },
        { name: "Welcome", value: s.welcomeChannelId ? `<#${s.welcomeChannelId}>` : "Not set", inline: true },
        { name: "Goodbye", value: s.goodbyeChannelId ? `<#${s.goodbyeChannelId}>` : "Not set", inline: true },
        { name: "Auto-Role", value: s.autoRoleId ? `<@&${s.autoRoleId}>` : "Not set", inline: true },
        { name: "Mod Log", value: s.modLogChannelId ? `<#${s.modLogChannelId}>` : "Not set", inline: true },
        { name: "Vanity URL", value: s.vanityUrl ? `discord.gg/${s.vanityUrl}` : "Not set", inline: true },
        { name: "Vanity Role", value: s.vanityRoleId ? `<@&${s.vanityRoleId}>` : "Not set", inline: true },
        { name: "🎤 VoiceMaster", value: s.voicemasterChannelId ? `<#${s.voicemasterChannelId}>` : "**Not set** — use `,setup voicemaster #channel`", inline: false },
        { name: "Level-Up Channel", value: s.levelUpChannelId ? `<#${s.levelUpChannelId}>` : "Same channel as message", inline: true }
      ).setTimestamp();
    await reply(message, { embeds: [embed] }); return;
  }

  if (sub === "welcome") {
    const channel = message.mentions.channels.first() as TextChannel | undefined;
    if (!channel) { await reply(message, "Usage: `,setup welcome #channel [message]`"); return; }
    const msg = args.slice(2).join(" ") || "Welcome to **{server}**, {user}! Enjoy your stay.";
    setGuildSettings(message.guildId, { welcomeChannelId: channel.id, welcomeMessage: msg });
    await reply(message, `✅ Welcome channel set to ${channel}. Message: \`${msg}\``);

  } else if (sub === "goodbye") {
    const channel = message.mentions.channels.first() as TextChannel | undefined;
    if (!channel) { await reply(message, "Usage: `,setup goodbye #channel [message]`"); return; }
    const msg = args.slice(2).join(" ") || "**{user}** has left **{server}**.";
    setGuildSettings(message.guildId, { goodbyeChannelId: channel.id, goodbyeMessage: msg });
    await reply(message, `✅ Goodbye channel set to ${channel}.`);

  } else if (sub === "autorole") {
    const role = message.mentions.roles.first();
    if (!role) { await reply(message, "Usage: `,setup autorole @role`"); return; }
    setGuildSettings(message.guildId, { autoRoleId: role.id });
    await reply(message, `✅ Auto-role set to <@&${role.id}>.`);

  } else if (sub === "modlog") {
    const channel = message.mentions.channels.first() as TextChannel | undefined;
    if (!channel) { await reply(message, "Usage: `,setup modlog #channel`"); return; }
    setGuildSettings(message.guildId, { modLogChannelId: channel.id });
    await reply(message, `✅ Mod log set to ${channel}.`);

  } else if (sub === "vanity") {
    const code = args[1];
    const role = message.mentions.roles.first();
    if (!code || !role) { await reply(message, "Usage: `,setup vanity <code> @role`  e.g. `,setup vanity myserver @VanityRole`"); return; }
    const clean = code.replace(/https?:\/\/discord\.gg\//i, "").replace(/\//g, "").toLowerCase();
    setGuildSettings(message.guildId, { vanityUrl: clean, vanityRoleId: role.id });
    await reply(message, `✅ Vanity configured! Users with \`discord.gg/${clean}\` in their status will receive <@&${role.id}>.`);

  } else if (sub === "voicemaster") {
    const channel = message.mentions.channels.first();
    if (!channel) { await reply(message, "Usage: `,setup voicemaster #channel`"); return; }
    setGuildSettings(message.guildId, { voicemasterChannelId: channel.id });
    await reply(message, `✅ VoiceMaster set! Users joining **${channel.name}** will get their own voice channel.`);

  } else if (sub === "prefix") {
    const prefix = args[1];
    if (!prefix || prefix.length > 3) { await reply(message, "Usage: `,setup prefix <1-3 chars>`"); return; }
    setGuildSettings(message.guildId, { prefix });
    await reply(message, `✅ Prefix changed to \`${prefix}\`.`);

  } else if (sub === "levelup") {
    const channel = message.mentions.channels.first() as TextChannel | undefined;
    if (!channel) { await reply(message, "Usage: `,setup levelup #channel`"); return; }
    setGuildSettings(message.guildId, { levelUpChannelId: channel.id });
    await reply(message, `✅ Level-up announcements will be sent to ${channel}.`);

  } else {
    await reply(message, `Unknown setup option. Run \`,setup view\` to see current config.`);
  }
}

export async function handleEmbed(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageMessages)) {
    await reply(message, "❌ You need **Manage Messages** permission."); return;
  }
  const text = args.join(" ");
  if (!text) { await reply(message, "Usage: `,embed <text>`  or  `,embed title | description`"); return; }
  const parts = text.split("|").map((p) => p.trim());
  const embed = new EmbedBuilder().setColor(0x5865f2).setTimestamp();
  if (parts.length >= 2) { embed.setTitle(parts[0]); embed.setDescription(parts[1]); }
  else embed.setDescription(text);
  await (message.channel as TextChannel).send({ embeds: [embed] });
  await message.delete().catch(() => null);
}
