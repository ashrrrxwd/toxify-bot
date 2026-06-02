import { Message, EmbedBuilder, PermissionFlagsBits } from "discord.js";
import { getGuildSettings, setGuildSettings } from "../../store.js";
import { AutoModConfig } from "../../types.js";

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

function defaultAutomod(): AutoModConfig {
  return { antiSpam: false, antiInvite: false, antiLinks: false, badWords: [], ignoredChannels: [], ignoredRoles: [], spamThreshold: 5 };
}

export async function handleAutomod(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
    await reply(message, "you need **Manage Server** permission."); return;
  }
  if (!message.guildId) return;
  const settings = getGuildSettings(message.guildId);
  const sub = args[0]?.toLowerCase();

  if (!sub || sub === "view" || sub === "status") {
    const am = settings.automod ?? defaultAutomod();
    const embed = new EmbedBuilder().setColor(0x2b2d31)
      .setTitle(`automod — ${message.guild?.name}`)
      .addFields(
        { name: "anti-spam",    value: am.antiSpam   ? `✅ on  (threshold: ${am.spamThreshold} msg/5s)` : "❌ off", inline: true },
        { name: "anti-invite",  value: am.antiInvite ? "✅ on" : "❌ off", inline: true },
        { name: "anti-links",   value: am.antiLinks  ? "✅ on" : "❌ off", inline: true },
        { name: "bad words",    value: am.badWords.length ? `${am.badWords.length} word${am.badWords.length !== 1 ? "s" : ""} — use \`,automod badwords list\`` : "none", inline: true },
        { name: "ignored channels", value: am.ignoredChannels.map((id) => `<#${id}>`).join(" ") || "none", inline: false },
        { name: "ignored roles",    value: am.ignoredRoles.map((id) => `<@&${id}>`).join(" ")   || "none", inline: false },
      )
      .setFooter({ text: "automod settings" }).setTimestamp();
    await reply(message, { embeds: [embed] });
    return;
  }

  const am: AutoModConfig = { ...defaultAutomod(), ...(settings.automod ?? {}) };

  if (sub === "antispam") {
    const val = args[1]?.toLowerCase();
    if (!val || !["on","off","threshold"].includes(val)) {
      await reply(message, "usage: `,automod antispam on|off` or `,automod antispam threshold <n>`"); return;
    }
    if (val === "threshold") {
      const n = parseInt(args[2]);
      if (isNaN(n) || n < 2 || n > 20) { await reply(message, "threshold must be 2–20."); return; }
      am.spamThreshold = n;
      setGuildSettings(message.guildId, { automod: am });
      await reply(message, `anti-spam threshold set to **${n} messages/5s**.`); return;
    }
    am.antiSpam = val === "on";
    setGuildSettings(message.guildId, { automod: am });
    await reply(message, `anti-spam is now **${am.antiSpam ? "on" : "off"}**.`); return;
  }

  if (sub === "antiinvite") {
    const val = args[1]?.toLowerCase();
    if (val !== "on" && val !== "off") { await reply(message, "usage: `,automod antiinvite on|off`"); return; }
    am.antiInvite = val === "on";
    setGuildSettings(message.guildId, { automod: am });
    await reply(message, `anti-invite is now **${am.antiInvite ? "on" : "off"}**.`); return;
  }

  if (sub === "antilinks") {
    const val = args[1]?.toLowerCase();
    if (val !== "on" && val !== "off") { await reply(message, "usage: `,automod antilinks on|off`"); return; }
    am.antiLinks = val === "on";
    setGuildSettings(message.guildId, { automod: am });
    await reply(message, `anti-links is now **${am.antiLinks ? "on" : "off"}**.`); return;
  }

  if (sub === "badword" || sub === "badwords") {
    const action = args[1]?.toLowerCase();
    if (!action) { await reply(message, "usage: `,automod badwords add <word>` | `remove <word>` | `list` | `clear`"); return; }
    if (action === "list") {
      await reply(message, am.badWords.length ? `bad words: ${am.badWords.map((w) => `\`${w}\``).join(", ")}` : "no bad words configured."); return;
    }
    if (action === "clear") {
      am.badWords = [];
      setGuildSettings(message.guildId, { automod: am });
      await reply(message, "bad word list cleared."); return;
    }
    const word = args.slice(2).join(" ").toLowerCase();
    if (!word) { await reply(message, "please specify a word."); return; }
    if (action === "add") {
      if (am.badWords.includes(word)) { await reply(message, `\`${word}\` is already on the list.`); return; }
      am.badWords.push(word);
      setGuildSettings(message.guildId, { automod: am });
      await reply(message, `added \`${word}\` to bad word list.`); return;
    }
    if (action === "remove") {
      const idx = am.badWords.indexOf(word);
      if (idx === -1) { await reply(message, `\`${word}\` not found.`); return; }
      am.badWords.splice(idx, 1);
      setGuildSettings(message.guildId, { automod: am });
      await reply(message, `removed \`${word}\` from bad word list.`); return;
    }
  }

  if (sub === "ignorechannel") {
    const ch = message.mentions.channels.first();
    if (!ch) { await reply(message, "mention a channel to toggle."); return; }
    const idx = am.ignoredChannels.indexOf(ch.id);
    if (idx === -1) { am.ignoredChannels.push(ch.id); await reply(message, `${ch} is now **ignored** by automod.`); }
    else { am.ignoredChannels.splice(idx, 1); await reply(message, `${ch} is no longer ignored.`); }
    setGuildSettings(message.guildId, { automod: am }); return;
  }

  if (sub === "ignorerole") {
    const role = message.mentions.roles.first();
    if (!role) { await reply(message, "mention a role to toggle."); return; }
    const idx = am.ignoredRoles.indexOf(role.id);
    if (idx === -1) { am.ignoredRoles.push(role.id); await reply(message, `**${role.name}** is now **ignored** by automod.`); }
    else { am.ignoredRoles.splice(idx, 1); await reply(message, `**${role.name}** is no longer ignored.`); }
    setGuildSettings(message.guildId, { automod: am }); return;
  }

  await reply(message, "unknown subcommand. use `,automod view|antispam|antiinvite|antilinks|badwords|ignorechannel|ignorerole`");
}
