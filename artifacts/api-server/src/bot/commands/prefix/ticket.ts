import {
  Message, EmbedBuilder, PermissionFlagsBits, TextChannel, ChannelType,
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ButtonInteraction, OverwriteType,
} from "discord.js";
import {
  getGuildSettings, setGuildSettings, createTicket, getTicket, updateTicket,
  deleteTicket, getGuildTickets, getTicketNumber,
} from "../../store.js";
import { randomUUID } from "crypto";

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

export function ticketOpenRow(): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId("ticket_open").setLabel("📩 Open a Ticket").setStyle(ButtonStyle.Primary),
  );
}

export function ticketActionRow(channelId: string): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`ticket_close_${channelId}`).setLabel("🔒 Close").setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId(`ticket_claim_${channelId}`).setLabel("✋ Claim").setStyle(ButtonStyle.Secondary),
  );
}

export async function handleTicket(message: Message, args: string[]): Promise<void> {
  if (!message.guildId || !message.guild) return;
  const sub = args[0]?.toLowerCase();

  // ── ,ticket setup ──────────────────────────────────────────────────────
  if (sub === "setup") {
    if (!message.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
      await reply(message, "you need **Manage Server** permission."); return;
    }
    const category = message.mentions.channels.first();
    if (!category || category.type !== ChannelType.GuildCategory) {
      await reply(message, "usage: `,ticket setup #category [#log-channel]`\nMention a **category** channel."); return;
    }
    const logCh = [...message.mentions.channels.values()][1] as TextChannel | undefined;
    setGuildSettings(message.guildId, {
      ticketCategoryId: category.id,
      ticketLogChannelId: logCh?.id,
    });

    // Post ticket panel in the channel where command was run
    const panel = await (message.channel as TextChannel).send({
      embeds: [new EmbedBuilder().setColor(0x3b82f6)
        .setTitle("🎟️ Support Tickets")
        .setDescription("Click the button below to open a support ticket.\nOur team will assist you as soon as possible.")
        .setFooter({ text: message.guild.name })],
      components: [ticketOpenRow()],
    });
    setGuildSettings(message.guildId, { ticketPanelMessageId: panel.id, ticketPanelChannelId: message.channelId });
    await reply(message, `ticket system set up!  •  category: **${category.name}**${logCh ? `  •  logs: ${logCh}` : ""}`);
    return;
  }

  // ── ,ticket add ────────────────────────────────────────────────────────
  if (sub === "add") {
    const ticket = getTicket(message.channelId);
    if (!ticket) { await reply(message, "this is not a ticket channel."); return; }
    if (!message.member?.permissions.has(PermissionFlagsBits.ManageChannels)) {
      await reply(message, "you need **Manage Channels** permission."); return;
    }
    const user = message.mentions.users.first();
    if (!user) { await reply(message, "usage: `,ticket add @user`"); return; }
    const ch = message.channel as TextChannel;
    await ch.permissionOverwrites.edit(user.id, { ViewChannel: true, SendMessages: true });
    await reply(message, `added **${user.tag}** to this ticket.`); return;
  }

  // ── ,ticket remove ─────────────────────────────────────────────────────
  if (sub === "remove") {
    const ticket = getTicket(message.channelId);
    if (!ticket) { await reply(message, "this is not a ticket channel."); return; }
    if (!message.member?.permissions.has(PermissionFlagsBits.ManageChannels)) {
      await reply(message, "you need **Manage Channels** permission."); return;
    }
    const user = message.mentions.users.first();
    if (!user || user.id === ticket.userId) { await reply(message, "usage: `,ticket remove @user`  (can't remove the ticket opener)"); return; }
    const ch = message.channel as TextChannel;
    await ch.permissionOverwrites.delete(user.id);
    await reply(message, `removed **${user.tag}** from this ticket.`); return;
  }

  // ── ,ticket rename ─────────────────────────────────────────────────────
  if (sub === "rename") {
    const ticket = getTicket(message.channelId);
    if (!ticket) { await reply(message, "this is not a ticket channel."); return; }
    if (!message.member?.permissions.has(PermissionFlagsBits.ManageChannels)) {
      await reply(message, "you need **Manage Channels** permission."); return;
    }
    const name = args.slice(1).join("-").toLowerCase().replace(/[^a-z0-9-]/g, "") || null;
    if (!name) { await reply(message, "usage: `,ticket rename <name>`"); return; }
    await (message.channel as TextChannel).setName(`ticket-${name}`);
    await reply(message, `renamed to **ticket-${name}**.`); return;
  }

  // ── ,ticket close ──────────────────────────────────────────────────────
  if (sub === "close") {
    await closeTicket(message.channel as TextChannel, message.author.tag, message.guild);
    return;
  }

  // ── ,ticket claim ──────────────────────────────────────────────────────
  if (sub === "claim") {
    const ticket = getTicket(message.channelId);
    if (!ticket) { await reply(message, "this is not a ticket channel."); return; }
    if (!message.member?.permissions.has(PermissionFlagsBits.ManageMessages)) {
      await reply(message, "you need **Manage Messages** permission."); return;
    }
    updateTicket(message.channelId, { claimedBy: message.author.id });
    await reply(message, `${message.author} claimed this ticket.`); return;
  }

  // ── ,ticket list ───────────────────────────────────────────────────────
  if (sub === "list") {
    if (!message.member?.permissions.has(PermissionFlagsBits.ManageMessages)) {
      await reply(message, "you need **Manage Messages** permission."); return;
    }
    const open = getGuildTickets(message.guildId, true);
    if (!open.length) { await reply(message, "no open tickets."); return; }
    const lines = open.map((t, i) => `\`${i + 1}\` <#${t.channelId}> — <@${t.userId}>  ${t.claimedBy ? `• claimed by <@${t.claimedBy}>` : ""}`);
    await reply(message, { embeds: [new EmbedBuilder().setColor(0x3b82f6).setTitle("open tickets").setDescription(lines.join("\n")).setTimestamp()] });
    return;
  }

  await reply(message, "usage: `,ticket setup|add|remove|rename|close|claim|list`");
}

export async function openTicket(guildId: string, guild: any, userId: string, username: string): Promise<TextChannel | null> {
  const settings = getGuildSettings(guildId);
  if (!settings.ticketCategoryId) return null;

  const openTickets = getGuildTickets(guildId, true).filter((t) => t.userId === userId);
  if (openTickets.length > 0) return null; // already has an open ticket

  const num = getTicketNumber(guildId) + 1;
  const category = guild.channels.cache.get(settings.ticketCategoryId);
  if (!category) return null;

  const ch: TextChannel = await guild.channels.create({
    name: `ticket-${String(num).padStart(4, "0")}`,
    type: ChannelType.GuildText,
    parent: settings.ticketCategoryId,
    permissionOverwrites: [
      { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
      { id: userId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
    ],
  });

  const ticket = {
    id: randomUUID(),
    channelId: ch.id,
    guildId,
    userId,
    createdAt: new Date(),
    closed: false,
  };
  createTicket(ticket);

  await ch.send({
    content: `<@${userId}>`,
    embeds: [new EmbedBuilder().setColor(0x3b82f6)
      .setTitle(`Ticket #${String(num).padStart(4, "0")}`)
      .setDescription(`Welcome **${username}**!\nDescribe your issue and a staff member will be with you shortly.`)
      .setFooter({ text: "Use the buttons below to close or claim this ticket." })
      .setTimestamp()],
    components: [ticketActionRow(ch.id)],
  });

  // Log to ticket log channel
  if (settings.ticketLogChannelId) {
    const logCh = guild.channels.cache.get(settings.ticketLogChannelId) as TextChannel | undefined;
    if (logCh) await logCh.send({ embeds: [new EmbedBuilder().setColor(0x27ae60).setDescription(`🎟️ **Ticket opened** by <@${userId}>  •  ${ch}`).setTimestamp()] }).catch(() => null);
  }

  return ch;
}

export async function closeTicket(channel: TextChannel, closedBy: string, guild: any): Promise<void> {
  const ticket = getTicket(channel.id);
  if (!ticket) { await channel.send("this is not a ticket channel.").catch(() => null); return; }
  if (ticket.closed) { await channel.send("ticket is already closed.").catch(() => null); return; }

  updateTicket(channel.id, { closed: true });

  await channel.send({ embeds: [new EmbedBuilder().setColor(0xc0392b).setDescription(`🔒 Ticket closed by **${closedBy}**.\nChannel will be deleted in 5 seconds.`).setTimestamp()] }).catch(() => null);

  const settings = getGuildSettings(ticket.guildId);
  if (settings.ticketLogChannelId) {
    const logCh = guild.channels.cache.get(settings.ticketLogChannelId) as TextChannel | undefined;
    if (logCh) await logCh.send({ embeds: [new EmbedBuilder().setColor(0xc0392b).setDescription(`🔒 **Ticket closed** by **${closedBy}**  •  was opened by <@${ticket.userId}>`).setTimestamp()] }).catch(() => null);
  }

  setTimeout(async () => {
    deleteTicket(channel.id);
    await channel.delete("Ticket closed").catch(() => null);
  }, 5000);
}
