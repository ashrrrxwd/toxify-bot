import {
  Message, EmbedBuilder, PermissionFlagsBits, TextChannel, ChannelType,
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ButtonInteraction,
  ModalBuilder, TextInputBuilder, TextInputStyle, AttachmentBuilder,
  StringSelectMenuBuilder, StringSelectMenuInteraction, ModalSubmitInteraction,
} from "discord.js";
import {
  getGuildSettings, setGuildSettings, createTicket, getTicket, updateTicket,
  deleteTicket, getGuildTickets, getTicketNumber,
} from "../../store.js";
import type { TicketConfig } from "../../types.js";
import { resolveChannel } from "../../utils/resolve-channel.js";
import { randomUUID } from "crypto";

const TICKET_TEXT_CHANNELS = [ChannelType.GuildText, ChannelType.GuildAnnouncement];

// ── Helpers ────────────────────────────────────────────────────────────────

function cfg(guildId: string): TicketConfig {
  return getGuildSettings(guildId).ticketConfig ?? {};
}

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

// ── UI builders ────────────────────────────────────────────────────────────

export function ticketOpenButton(guildId: string): ActionRowBuilder<ButtonBuilder> {
  const label = cfg(guildId).buttonLabel ?? "Open a Ticket";
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("ticket_open")
      .setLabel(`${label}`)
      .setStyle(ButtonStyle.Primary),
  );
}

export function buildPanelEmbed(guildId: string, guildName: string): EmbedBuilder {
  const c = cfg(guildId);
  return new EmbedBuilder()
    .setColor(c.embedColor ?? 0x3b82f6)
    .setTitle("Support Tickets")
    .setDescription(
      c.panelDescription ??
      "Click the button below to open a support ticket.\nOur team will assist you as soon as possible.",
    )
    .setFooter({ text: guildName });
}

export function ticketActionRow(channelId: string): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`ticket_close_${channelId}`).setLabel("Close").setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId(`ticket_claim_${channelId}`).setLabel("Claim").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`ticket_transcript_${channelId}`).setLabel("Transcript").setStyle(ButtonStyle.Secondary),
  );
}

export function topicSelectRow(topics: string[]): ActionRowBuilder<StringSelectMenuBuilder> {
  return new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId("ticket_topic")
      .setPlaceholder("Select a topic…")
      .addOptions(topics.slice(0, 25).map((t) => ({ label: t.slice(0, 100), value: t.slice(0, 100) }))),
  );
}

export function ticketOpenModal(topic?: string): ModalBuilder {
  const encoded = topic ? Buffer.from(topic).toString("base64").slice(0, 80) : "";
  return new ModalBuilder()
    .setCustomId(topic ? `ticket_modal_${encoded}` : "ticket_modal")
    .setTitle(topic ? `Topic: ${topic.slice(0, 40)}` : "Open a Support Ticket")
    .addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("ticket_subject")
          .setLabel("Describe your issue")
          .setStyle(TextInputStyle.Paragraph)
          .setMinLength(10)
          .setMaxLength(500)
          .setPlaceholder("Provide as much detail as possible…")
          .setRequired(true),
      ),
    );
}

// ── Transcript builder ─────────────────────────────────────────────────────

async function buildTranscript(channel: TextChannel, ticket: any): Promise<Buffer> {
  let messages: any[] = [];
  let lastId: string | undefined;
  for (let i = 0; i < 3; i++) {
    const batch = await channel.messages.fetch({ limit: 100, before: lastId }).catch(() => null);
    if (!batch || batch.size === 0) break;
    messages.push(...batch.values());
    lastId = batch.last()?.id;
    if (batch.size < 100) break;
  }
  messages.reverse();

  const lines = [
    "=".repeat(60),
    "TICKET TRANSCRIPT",
    "=".repeat(60),
    `Guild:      ${channel.guild.name} (${channel.guild.id})`,
    `Channel:    #${channel.name}`,
    `Opened by:  ${ticket.userId}`,
    ticket.topic   ? `Topic:      ${ticket.topic}`               : null,
    ticket.subject ? `Issue:      ${ticket.subject.slice(0, 200)}` : null,
    ticket.claimedBy ? `Claimed by: ${ticket.claimedBy}`         : null,
    `Created:    ${ticket.createdAt.toUTCString()}`,
    `Exported:   ${new Date().toUTCString()}`,
    `Messages:   ${messages.length}`,
    "─".repeat(60),
    "",
    ...messages.map((m) => {
      const ts = m.createdAt.toISOString().replace("T", " ").slice(0, 19);
      let content = m.content || "";
      if (!content && m.embeds.length) content = "[embed]";
      if (!content && m.attachments.size) content = "[attachment]";
      if (!content) content = "[no content]";
      return `[${ts}] ${m.author.tag}: ${content}`;
    }),
  ]
    .filter((l) => l !== null)
    .join("\n");

  return Buffer.from(lines, "utf-8");
}

// ── Command handler ────────────────────────────────────────────────────────

export async function handleTicket(message: Message, args: string[]): Promise<void> {
  if (!message.guildId || !message.guild) return;
  const sub = args[0]?.toLowerCase();

  // ── ,ticket setup #category [#log] ──────────────────────────────────────
  if (sub === "setup") {
    if (!message.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
      await reply(message, "you need **Manage Server** permission."); return;
    }
    const mentioned = [...message.mentions.channels.values()];
    const catMention = mentioned.find((c) => c.type === ChannelType.GuildCategory);
    const nonCatMention = mentioned.find((c) => c.type !== ChannelType.GuildCategory) as TextChannel | undefined;
    const nameText = args.slice(1).filter((a) => !/^<#\d+>$/.test(a)).join(" ").trim();

    let category = catMention ?? (nameText ? resolveChannel(message.guild, nameText, [ChannelType.GuildCategory]) : undefined);
    if (!category || category.type !== ChannelType.GuildCategory) {
      await reply(message, "usage: `,ticket setup <category> [#log]`\nType the **category name** (e.g. `,ticket setup Support`) or mention/ID it."); return;
    }
    // Optional log channel — accepts a #mention/ID, or (when the category was a
    // mention) the remaining text as a channel name.
    let logCh = nonCatMention;
    if (!logCh && catMention && nameText) {
      logCh = resolveChannel(message.guild, nameText, TICKET_TEXT_CHANNELS) as TextChannel | undefined;
    }
    setGuildSettings(message.guildId, {
      ticketCategoryId: category.id,
      ticketLogChannelId: logCh?.id,
    });
    const panel = await (message.channel as TextChannel).send({
      embeds: [buildPanelEmbed(message.guildId, message.guild.name)],
      components: [ticketOpenButton(message.guildId)],
    });
    setGuildSettings(message.guildId, { ticketPanelMessageId: panel.id, ticketPanelChannelId: message.channelId });
    await reply(message, `ticket system set up!  •  category: **${category.name}**${logCh ? `  •  logs: ${logCh}` : ""}`);
    return;
  }

  // ── ,ticket panel ────────────────────────────────────────────────────────
  if (sub === "panel") {
    if (!message.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
      await reply(message, "you need **Manage Server** permission."); return;
    }
    const action = args[1]?.toLowerCase();
    const c = cfg(message.guildId);

    if (action === "description" || action === "desc") {
      const text = args.slice(2).join(" ");
      if (!text) { await reply(message, "usage: `,ticket panel description <text>`"); return; }
      setGuildSettings(message.guildId, { ticketConfig: { ...c, panelDescription: text } });
      await reply(message, "panel description updated. Run `,ticket panel refresh` to apply."); return;
    }
    if (action === "color" || action === "colour") {
      const hex = args[2]?.replace("#", "");
      if (!hex || !/^[0-9a-fA-F]{6}$/.test(hex)) {
        await reply(message, "usage: `,ticket panel color <hex>`  e.g. `,ticket panel color ff6600`"); return;
      }
      setGuildSettings(message.guildId, { ticketConfig: { ...c, embedColor: parseInt(hex, 16) } });
      await reply(message, `panel color set to **#${hex.toUpperCase()}**.`); return;
    }
    if (action === "button") {
      const label = args.slice(2).join(" ").slice(0, 50);
      if (!label) { await reply(message, "usage: `,ticket panel button <label>`"); return; }
      setGuildSettings(message.guildId, { ticketConfig: { ...c, buttonLabel: label } });
      await reply(message, `button label set to **${label}**.`); return;
    }
    if (action === "refresh") {
      const settings = getGuildSettings(message.guildId);
      if (!settings.ticketPanelChannelId || !settings.ticketPanelMessageId) {
        await reply(message, "no panel found — run `,ticket setup` first."); return;
      }
      const panelCh = message.guild.channels.cache.get(settings.ticketPanelChannelId) as TextChannel | undefined;
      if (!panelCh) { await reply(message, "panel channel not found."); return; }
      const panelMsg = await panelCh.messages.fetch(settings.ticketPanelMessageId).catch(() => null);
      if (!panelMsg) { await reply(message, "panel message not found — re-run `,ticket setup`."); return; }
      await panelMsg.edit({
        embeds: [buildPanelEmbed(message.guildId, message.guild.name)],
        components: [ticketOpenButton(message.guildId)],
      });
      await reply(message, "panel refreshed."); return;
    }
    await reply(message, "usage: `,ticket panel description|color|button|refresh`"); return;
  }

  // ── ,ticket config ───────────────────────────────────────────────────────
  if (sub === "config") {
    if (!message.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
      await reply(message, "you need **Manage Server** permission."); return;
    }
    const action = args[1]?.toLowerCase();
    const c = cfg(message.guildId);

    if (action === "staffrole") {
      const role = message.mentions.roles.first();
      if (!role) { await reply(message, "usage: `,ticket config staffrole @role`"); return; }
      setGuildSettings(message.guildId, { ticketConfig: { ...c, staffRoleId: role.id } });
      await reply(message, `staff role set to **${role.name}** — auto-added to all new tickets.`); return;
    }
    if (action === "maxperuser") {
      const n = parseInt(args[2]);
      if (isNaN(n) || n < 1 || n > 5) { await reply(message, "usage: `,ticket config maxperuser <1-5>`"); return; }
      setGuildSettings(message.guildId, { ticketConfig: { ...c, maxPerUser: n } });
      await reply(message, `max tickets per user set to **${n}**.`); return;
    }
    if (action === "topics") {
      const topicAction = args[2]?.toLowerCase();
      const topics = [...(c.topics ?? [])];
      if (topicAction === "list") {
        await reply(message, topics.length
          ? `topics:\n${topics.map((t, i) => `\`${i + 1}.\` ${t}`).join("\n")}`
          : "no topics configured.");
        return;
      }
      if (topicAction === "add") {
        const topic = args.slice(3).join(" ").trim();
        if (!topic) { await reply(message, "usage: `,ticket config topics add <topic>`"); return; }
        if (topics.length >= 25) { await reply(message, "max 25 topics."); return; }
        topics.push(topic);
        setGuildSettings(message.guildId, { ticketConfig: { ...c, topics } });
        await reply(message, `added topic: **${topic}**.`); return;
      }
      if (topicAction === "remove") {
        const idx = parseInt(args[3]) - 1;
        if (isNaN(idx) || idx < 0 || idx >= topics.length) {
          await reply(message, "invalid number. Use `,ticket config topics list` to see topics."); return;
        }
        const removed = topics.splice(idx, 1)[0];
        setGuildSettings(message.guildId, { ticketConfig: { ...c, topics } });
        await reply(message, `removed topic: **${removed}**.`); return;
      }
      if (topicAction === "clear") {
        setGuildSettings(message.guildId, { ticketConfig: { ...c, topics: [] } });
        await reply(message, "topics cleared."); return;
      }
      await reply(message, "usage: `,ticket config topics add|remove|list|clear`"); return;
    }
    if (action === "view") {
      const settings = getGuildSettings(message.guildId);
      const embed = new EmbedBuilder()
        .setColor(c.embedColor ?? 0x3b82f6)
        .setTitle("Ticket Config")
        .addFields(
          { name: "category",     value: settings.ticketCategoryId  ? `<#${settings.ticketCategoryId}>`   : "not set", inline: true },
          { name: "log channel",  value: settings.ticketLogChannelId ? `<#${settings.ticketLogChannelId}>` : "not set", inline: true },
          { name: "staff role",   value: c.staffRoleId              ? `<@&${c.staffRoleId}>`              : "not set", inline: true },
          { name: "max/user",     value: String(c.maxPerUser ?? 1),                                                    inline: true },
          { name: "button label", value: c.buttonLabel ?? "Open a Ticket",                                             inline: true },
          { name: "color",        value: c.embedColor ? `#${c.embedColor.toString(16).padStart(6, "0").toUpperCase()}` : "default", inline: true },
          { name: "topics",       value: (c.topics ?? []).map((t, i) => `\`${i + 1}.\` ${t}`).join("\n") || "none" },
          { name: "blacklisted",  value: String((c.blacklist ?? []).length) + " user(s)", inline: true },
        )
        .setTimestamp();
      await reply(message, { embeds: [embed] }); return;
    }
    await reply(message, "usage: `,ticket config staffrole|maxperuser|topics|view`"); return;
  }

  // ── ,ticket blacklist ────────────────────────────────────────────────────
  if (sub === "blacklist") {
    if (!message.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
      await reply(message, "you need **Manage Server** permission."); return;
    }
    const action = args[1]?.toLowerCase();
    const c = cfg(message.guildId);
    const bl = [...(c.blacklist ?? [])];

    if (action === "add") {
      const user = message.mentions.users.first();
      if (!user) { await reply(message, "usage: `,ticket blacklist add @user`"); return; }
      if (bl.includes(user.id)) { await reply(message, `**${user.tag}** is already blacklisted.`); return; }
      bl.push(user.id);
      setGuildSettings(message.guildId, { ticketConfig: { ...c, blacklist: bl } });
      await reply(message, `**${user.tag}** blacklisted from opening tickets.`); return;
    }
    if (action === "remove") {
      const user = message.mentions.users.first();
      if (!user) { await reply(message, "usage: `,ticket blacklist remove @user`"); return; }
      const idx = bl.indexOf(user.id);
      if (idx === -1) { await reply(message, `**${user.tag}** is not blacklisted.`); return; }
      bl.splice(idx, 1);
      setGuildSettings(message.guildId, { ticketConfig: { ...c, blacklist: bl } });
      await reply(message, `**${user.tag}** removed from ticket blacklist.`); return;
    }
    if (action === "list") {
      if (!bl.length) { await reply(message, "ticket blacklist is empty."); return; }
      const lines = bl.map((id, i) => `\`${i + 1}\` <@${id}> (\`${id}\`)`);
      await reply(message, {
        embeds: [new EmbedBuilder().setColor(0xc0392b).setTitle("Ticket Blacklist").setDescription(lines.join("\n")).setTimestamp()],
      });
      return;
    }
    await reply(message, "usage: `,ticket blacklist add|remove|list`"); return;
  }

  // ── ,ticket add @user ────────────────────────────────────────────────────
  if (sub === "add") {
    const ticket = getTicket(message.channelId);
    if (!ticket) { await reply(message, "this is not a ticket channel."); return; }
    if (!message.member?.permissions.has(PermissionFlagsBits.ManageChannels)) {
      await reply(message, "you need **Manage Channels** permission."); return;
    }
    const user = message.mentions.users.first();
    if (!user) { await reply(message, "usage: `,ticket add @user`"); return; }
    const ch = message.channel as TextChannel;
    await ch.permissionOverwrites.edit(user.id, {
      ViewChannel: true, SendMessages: true, ReadMessageHistory: true, AttachFiles: true,
    });
    await reply(message, {
      embeds: [new EmbedBuilder().setColor(0x27ae60).setDescription(`Added **${user.tag}** to this ticket.`)],
    });
    return;
  }

  // ── ,ticket remove @user ─────────────────────────────────────────────────
  if (sub === "remove") {
    const ticket = getTicket(message.channelId);
    if (!ticket) { await reply(message, "this is not a ticket channel."); return; }
    if (!message.member?.permissions.has(PermissionFlagsBits.ManageChannels)) {
      await reply(message, "you need **Manage Channels** permission."); return;
    }
    const user = message.mentions.users.first();
    if (!user || user.id === ticket.userId) {
      await reply(message, "can't remove the ticket opener."); return;
    }
    await (message.channel as TextChannel).permissionOverwrites.delete(user.id);
    await reply(message, {
      embeds: [new EmbedBuilder().setColor(0xe74c3c).setDescription(`Removed **${user.tag}** from this ticket.`)],
    });
    return;
  }

  // ── ,ticket rename <name> ────────────────────────────────────────────────
  if (sub === "rename") {
    const ticket = getTicket(message.channelId);
    if (!ticket) { await reply(message, "this is not a ticket channel."); return; }
    if (!message.member?.permissions.has(PermissionFlagsBits.ManageChannels)) {
      await reply(message, "you need **Manage Channels** permission."); return;
    }
    const name = args.slice(1).join("-").toLowerCase().replace(/[^a-z0-9-]/g, "");
    if (!name) { await reply(message, "usage: `,ticket rename <name>`"); return; }
    await (message.channel as TextChannel).setName(`ticket-${name}`);
    await reply(message, `renamed to **ticket-${name}**.`); return;
  }

  // ── ,ticket close [reason] ───────────────────────────────────────────────
  if (sub === "close") {
    const reason = args.slice(1).join(" ") || undefined;
    await closeTicket(message.channel as TextChannel, message.author.tag, message.guild, reason);
    return;
  }

  // ── ,ticket claim ────────────────────────────────────────────────────────
  if (sub === "claim") {
    const ticket = getTicket(message.channelId);
    if (!ticket) { await reply(message, "this is not a ticket channel."); return; }
    if (!message.member?.permissions.has(PermissionFlagsBits.ManageMessages)) {
      await reply(message, "you need **Manage Messages** permission."); return;
    }
    if (ticket.claimedBy) {
      await reply(message, `already claimed by <@${ticket.claimedBy}>.`); return;
    }
    updateTicket(message.channelId, { claimedBy: message.author.id });
    const ch = message.channel as TextChannel;
    await ch.setName(ch.name.replace(/^ticket-/, "claimed-")).catch(() => null);
    await reply(message, {
      embeds: [new EmbedBuilder().setColor(0xf0b132).setDescription(`${message.author} **claimed** this ticket.`)],
    });
    return;
  }

  // ── ,ticket unclaim ──────────────────────────────────────────────────────
  if (sub === "unclaim") {
    const ticket = getTicket(message.channelId);
    if (!ticket) { await reply(message, "this is not a ticket channel."); return; }
    if (ticket.claimedBy !== message.author.id && !message.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
      await reply(message, "you didn't claim this ticket."); return;
    }
    updateTicket(message.channelId, { claimedBy: undefined });
    const ch = message.channel as TextChannel;
    await ch.setName(ch.name.replace(/^claimed-/, "ticket-")).catch(() => null);
    await reply(message, {
      embeds: [new EmbedBuilder().setColor(0x4e5058).setDescription("Ticket unclaimed.")],
    });
    return;
  }

  // ── ,ticket transcript ───────────────────────────────────────────────────
  if (sub === "transcript") {
    const ticket = getTicket(message.channelId);
    if (!ticket) { await reply(message, "this is not a ticket channel."); return; }
    if (!message.member?.permissions.has(PermissionFlagsBits.ManageMessages)) {
      await reply(message, "you need **Manage Messages** permission."); return;
    }
    await reply(message, "generating transcript…");
    const buf = await buildTranscript(message.channel as TextChannel, ticket);
    await (message.channel as TextChannel).send({
      embeds: [new EmbedBuilder().setColor(0x2b2d31)
        .setDescription(`transcript for **${(message.channel as TextChannel).name}**`)
        .setTimestamp()],
      files: [new AttachmentBuilder(buf, { name: `transcript-${(message.channel as TextChannel).name}.txt` })],
    }).catch(() => null);
    return;
  }

  // ── ,ticket list ─────────────────────────────────────────────────────────
  if (sub === "list") {
    if (!message.member?.permissions.has(PermissionFlagsBits.ManageMessages)) {
      await reply(message, "you need **Manage Messages** permission."); return;
    }
    const open = getGuildTickets(message.guildId, true);
    if (!open.length) { await reply(message, "no open tickets."); return; }
    const lines = open.map((t, i) => {
      const claim = t.claimedBy ? ` • <@${t.claimedBy}>` : "";
      const topicPart = t.topic ? ` • \`${t.topic.slice(0, 25)}\`` : "";
      return `\`${String(i + 1).padStart(2)}\` <#${t.channelId}> — <@${t.userId}>${topicPart}${claim}`;
    });
    await reply(message, {
      embeds: [new EmbedBuilder()
        .setColor(cfg(message.guildId).embedColor ?? 0x3b82f6)
        .setTitle(`Open Tickets — ${open.length}`)
        .setDescription(lines.join("\n"))
        .setTimestamp()],
    });
    return;
  }

  await reply(message, [
    "**Ticket commands:**",
    "`,ticket setup #category [#log]`  •  `,ticket panel description|color|button|refresh`",
    "`,ticket config staffrole|maxperuser|topics|view`  •  `,ticket blacklist add|remove|list`",
    "`,ticket add|remove @user`  •  `,ticket close [reason]`  •  `,ticket claim|unclaim`",
    "`,ticket rename <name>`  •  `,ticket transcript`  •  `,ticket list`",
  ].join("\n"));
}

// ── Open ticket (called from button interaction) ───────────────────────────

export async function openTicket(
  guildId: string,
  guild: any,
  userId: string,
  username: string,
  subject?: string,
  topic?: string,
): Promise<TextChannel | null> {
  const settings = getGuildSettings(guildId);
  if (!settings.ticketCategoryId) return null;

  const c = settings.ticketConfig ?? {};

  // Blacklist check
  if ((c.blacklist ?? []).includes(userId)) return null;

  // Max per user check
  const max = c.maxPerUser ?? 1;
  const userOpen = getGuildTickets(guildId, true).filter((t) => t.userId === userId);
  if (userOpen.length >= max) return null;

  const category = guild.channels.cache.get(settings.ticketCategoryId);
  if (!category) return null;

  const num = getTicketNumber(guildId) + 1;

  const permOverwrites: any[] = [
    { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    {
      id: userId,
      allow: [
        PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles,
      ],
    },
  ];
  if (c.staffRoleId) {
    permOverwrites.push({
      id: c.staffRoleId,
      allow: [
        PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageMessages,
      ],
    });
  }

  const ch: TextChannel = await guild.channels.create({
    name: `ticket-${String(num).padStart(4, "0")}`,
    type: ChannelType.GuildText,
    parent: settings.ticketCategoryId,
    permissionOverwrites: permOverwrites,
  });

  const ticket = {
    id: randomUUID(), channelId: ch.id, guildId, userId,
    topic, subject, createdAt: new Date(), closed: false,
  };
  createTicket(ticket);

  // Build welcome embed
  let desc = `Welcome <@${userId}>!`;
  if (topic) desc += `\n\n**Topic:** ${topic}`;
  if (subject) desc += `\n\n**Issue:**\n${subject}`;
  if (!topic && !subject) desc += "\nDescribe your issue and a staff member will be with you shortly.";

  const embed = new EmbedBuilder()
    .setColor(c.embedColor ?? 0x3b82f6)
    .setTitle(`Ticket #${String(num).padStart(4, "0")}`)
    .setDescription(desc)
    .setFooter({ text: "Close • Claim • Transcript — use the buttons below." })
    .setTimestamp();

  await ch.send({
    content: `<@${userId}>${c.staffRoleId ? `  <@&${c.staffRoleId}>` : ""}`,
    embeds: [embed],
    components: [ticketActionRow(ch.id)],
  });

  // Log
  if (settings.ticketLogChannelId) {
    const logCh = guild.channels.cache.get(settings.ticketLogChannelId) as TextChannel | undefined;
    if (logCh) {
      await logCh.send({
        embeds: [new EmbedBuilder().setColor(0x27ae60)
          .setTitle("Ticket Opened")
          .addFields(
            { name: "User",    value: `<@${userId}> (\`${userId}\`)`, inline: true },
            { name: "Channel", value: `${ch}`,                         inline: true },
            { name: "Topic",   value: topic ?? "—",                    inline: true },
            { name: "Issue",   value: (subject ?? "—").slice(0, 300),  inline: false },
          ).setTimestamp()],
      }).catch(() => null);
    }
  }

  return ch;
}

// ── Close ticket (called from button or command) ───────────────────────────

export async function closeTicket(
  channel: TextChannel,
  closedBy: string,
  guild: any,
  reason?: string,
): Promise<void> {
  const ticket = getTicket(channel.id);
  if (!ticket) { await channel.send("this is not a ticket channel.").catch(() => null); return; }
  if (ticket.closed) { await channel.send("ticket is already closed.").catch(() => null); return; }

  updateTicket(channel.id, { closed: true });

  // Generate transcript
  let transcriptBuf: Buffer | null = null;
  try { transcriptBuf = await buildTranscript(channel, ticket); } catch { /* non-fatal */ }

  await channel.send({
    embeds: [new EmbedBuilder().setColor(0xc0392b)
      .setTitle("Ticket Closed")
      .setDescription(
        `Closed by **${closedBy}**${reason ? `\n**Reason:** ${reason}` : ""}\n\nChannel deletes in **5 seconds**.`,
      )
      .setTimestamp()],
  }).catch(() => null);

  // Log + transcript
  const settings = getGuildSettings(ticket.guildId);
  if (settings.ticketLogChannelId) {
    const logCh = guild.channels.cache.get(settings.ticketLogChannelId) as TextChannel | undefined;
    if (logCh) {
      await logCh.send({
        embeds: [new EmbedBuilder().setColor(0xc0392b)
          .setTitle("Ticket Closed")
          .addFields(
            { name: "Opened by",  value: `<@${ticket.userId}> (\`${ticket.userId}\`)`,     inline: true },
            { name: "Closed by",  value: closedBy,                                          inline: true },
            { name: "Claimed by", value: ticket.claimedBy ? `<@${ticket.claimedBy}>` : "—", inline: true },
            { name: "Topic",      value: ticket.topic ?? "—",                               inline: true },
            { name: "Reason",     value: reason ?? "—",                                     inline: true },
          ).setTimestamp()],
        files: transcriptBuf
          ? [new AttachmentBuilder(transcriptBuf, { name: `transcript-${channel.name}.txt` })]
          : [],
      }).catch(() => null);
    }
  }

  setTimeout(async () => {
    deleteTicket(channel.id);
    await channel.delete("Ticket closed").catch(() => null);
  }, 5000);
}

// ── Transcript button handler ──────────────────────────────────────────────

export async function handleTranscriptButton(btn: ButtonInteraction, channelId: string): Promise<void> {
  const channel = btn.channel as TextChannel;
  const ticket = getTicket(channelId);
  if (!ticket) { await btn.reply({ content: "ticket data not found.", ephemeral: true }); return; }

  await btn.deferReply({ ephemeral: true });
  try {
    const buf = await buildTranscript(channel, ticket);
    await btn.editReply({
      embeds: [new EmbedBuilder().setColor(0x2b2d31)
        .setDescription(`transcript for **${channel.name}**`)
        .setTimestamp()],
      files: [new AttachmentBuilder(buf, { name: `transcript-${channel.name}.txt` })],
    });
  } catch (err) {
    await btn.editReply("failed to generate transcript.");
  }
}
