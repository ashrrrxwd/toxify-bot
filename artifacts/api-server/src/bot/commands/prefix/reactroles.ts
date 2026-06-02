import {
  Message, EmbedBuilder, PermissionFlagsBits, TextChannel,
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ButtonInteraction,
} from "discord.js";
import {
  getGuildSettings,
  setReactionRolePanel, getReactionRolePanel, deleteReactionRolePanel, getGuildReactionRolePanels,
} from "../../store.js";

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

function buildPanelComponents(roles: { emoji: string; roleId: string; label?: string }[]): ActionRowBuilder<ButtonBuilder>[] {
  const rows: ActionRowBuilder<ButtonBuilder>[] = [];
  let current = new ActionRowBuilder<ButtonBuilder>();
  let count = 0;
  for (const r of roles) {
    if (count === 5) { rows.push(current); current = new ActionRowBuilder<ButtonBuilder>(); count = 0; }
    current.addComponents(
      new ButtonBuilder()
        .setCustomId(`rr_${r.roleId}`)
        .setLabel(r.label ?? r.emoji)
        .setEmoji(r.emoji)
        .setStyle(ButtonStyle.Secondary),
    );
    count++;
  }
  if (count > 0) rows.push(current);
  return rows;
}

export async function handleReactRole(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageRoles)) {
    await reply(message, "you need **Manage Roles** permission."); return;
  }
  if (!message.guildId || !message.guild) return;
  const sub = args[0]?.toLowerCase();

  // ── ,reactrole create [#channel] <title> ──────────────────────────────
  if (sub === "create") {
    const ch = (message.mentions.channels.first() as TextChannel | undefined) ?? (message.channel as TextChannel);
    const title = args.filter((a) => !a.startsWith("<#")).slice(1).join(" ") || "Role Selection";
    const panelMsg = await ch.send({
      embeds: [new EmbedBuilder().setColor(0x6c5ce7)
        .setTitle(title)
        .setDescription("Click a button below to add or remove a role.\nButtons will appear once roles are added via `,reactrole add`.")
        .setFooter({ text: "Reaction Roles" })],
    });
    setReactionRolePanel(message.guildId, panelMsg.id, {
      messageId: panelMsg.id, channelId: ch.id, guildId: message.guildId, title, roles: [],
    });
    await reply(message, `panel created in ${ch}. Add roles with \`,reactrole add ${panelMsg.id} <emoji> @role [label]\``);
    return;
  }

  // ── ,reactrole add <msgId> <emoji> @role [label] ──────────────────────
  if (sub === "add") {
    const msgId = args[1];
    const emoji = args[2];
    const role = message.mentions.roles.first();
    if (!msgId || !emoji || !role) {
      await reply(message, "usage: `,reactrole add <panelMessageId> <emoji> @role [label]`"); return;
    }
    const panel = getReactionRolePanel(message.guildId, msgId);
    if (!panel) { await reply(message, "panel not found. Use `,reactrole create` first."); return; }
    if (panel.roles.find((r) => r.roleId === role.id)) { await reply(message, "that role is already on this panel."); return; }
    if (panel.roles.length >= 25) { await reply(message, "max 25 roles per panel."); return; }
    const label = args.slice(4).join(" ") || undefined;
    panel.roles.push({ emoji, roleId: role.id, label });
    setReactionRolePanel(message.guildId, msgId, panel);

    // Update the panel message
    const ch = message.guild.channels.cache.get(panel.channelId) as TextChannel | undefined;
    const panelMsg = ch ? await ch.messages.fetch(msgId).catch(() => null) : null;
    if (panelMsg) {
      const roleLines = panel.roles.map((r) => `${r.emoji} <@&${r.roleId}>${r.label ? `  —  ${r.label}` : ""}`).join("\n");
      await panelMsg.edit({
        embeds: [new EmbedBuilder().setColor(0x6c5ce7).setTitle(panel.title).setDescription(roleLines).setFooter({ text: "Click a button to toggle a role" })],
        components: buildPanelComponents(panel.roles),
      }).catch(() => null);
    }
    await reply(message, `added ${emoji} **${role.name}** to panel.`); return;
  }

  // ── ,reactrole remove <msgId> @role ───────────────────────────────────
  if (sub === "remove") {
    const msgId = args[1];
    const role = message.mentions.roles.first();
    if (!msgId || !role) { await reply(message, "usage: `,reactrole remove <panelMessageId> @role`"); return; }
    const panel = getReactionRolePanel(message.guildId, msgId);
    if (!panel) { await reply(message, "panel not found."); return; }
    const idx = panel.roles.findIndex((r) => r.roleId === role.id);
    if (idx === -1) { await reply(message, "role not found on this panel."); return; }
    panel.roles.splice(idx, 1);
    setReactionRolePanel(message.guildId, msgId, panel);
    const ch = message.guild.channels.cache.get(panel.channelId) as TextChannel | undefined;
    const panelMsg = ch ? await ch.messages.fetch(msgId).catch(() => null) : null;
    if (panelMsg) {
      const roleLines = panel.roles.map((r) => `${r.emoji} <@&${r.roleId}>${r.label ? `  —  ${r.label}` : ""}`).join("\n") || "No roles yet.";
      await panelMsg.edit({
        embeds: [new EmbedBuilder().setColor(0x6c5ce7).setTitle(panel.title).setDescription(roleLines).setFooter({ text: "Click a button to toggle a role" })],
        components: buildPanelComponents(panel.roles),
      }).catch(() => null);
    }
    await reply(message, `removed **${role.name}** from panel.`); return;
  }

  // ── ,reactrole delete <msgId> ─────────────────────────────────────────
  if (sub === "delete") {
    const msgId = args[1];
    if (!msgId) { await reply(message, "usage: `,reactrole delete <panelMessageId>`"); return; }
    const deleted = deleteReactionRolePanel(message.guildId, msgId);
    await reply(message, deleted ? "panel deleted from store. Delete the message manually." : "panel not found."); return;
  }

  // ── ,reactrole list ───────────────────────────────────────────────────
  if (sub === "list") {
    const panels = getGuildReactionRolePanels(message.guildId);
    if (!panels.length) { await reply(message, "no reaction role panels in this server."); return; }
    const lines = panels.map((p, i) => `\`${i + 1}\` **${p.title}**  •  ${p.roles.length} role${p.roles.length !== 1 ? "s" : ""}  •  msgId: \`${p.messageId}\`  •  <#${p.channelId}>`);
    await reply(message, { embeds: [new EmbedBuilder().setColor(0x6c5ce7).setTitle("reaction role panels").setDescription(lines.join("\n")).setTimestamp()] }); return;
  }

  await reply(message, "usage: `,reactrole create|add|remove|delete|list`");
}

export async function handleReactRoleButton(interaction: ButtonInteraction): Promise<void> {
  const roleId = interaction.customId.replace("rr_", "");
  const guild = interaction.guild;
  if (!guild) return;
  const member = await guild.members.fetch(interaction.user.id).catch(() => null);
  if (!member) return;

  const role = guild.roles.cache.get(roleId);
  if (!role) { await interaction.reply({ content: "role not found.", ephemeral: true }); return; }
  if (role.managed) { await interaction.reply({ content: "that role is managed and can't be assigned.", ephemeral: true }); return; }

  try {
    if (member.roles.cache.has(roleId)) {
      await member.roles.remove(roleId);
      await interaction.reply({ content: `removed **${role.name}** from your roles.`, ephemeral: true });
    } else {
      await member.roles.add(roleId);
      await interaction.reply({ content: `added **${role.name}** to your roles.`, ephemeral: true });
    }
  } catch {
    await interaction.reply({ content: "failed to toggle role — check my role hierarchy.", ephemeral: true });
  }
}
