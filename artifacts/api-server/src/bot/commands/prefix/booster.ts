import {
  Message,
  EmbedBuilder,
  PermissionFlagsBits,
  Role,
  GuildPremiumTier,
} from "discord.js";
import { getBoosterRole, setBoosterRole, deleteBoosterRole } from "../../store.js";

const C = { main: 0x2b2d31, green: 0x57f287, red: 0xed4245, pink: 0xf47fff };

// Server boost requirements for the optional perks (Discord gates these by
// server Boost Level). Custom solid colours unlock at Level 1, role icons at
// Level 2.
const COLOR_MIN_TIER = GuildPremiumTier.Tier1; // 1
const ICON_MIN_TIER = GuildPremiumTier.Tier2; // 2

function reply(message: Message, content: string | object) {
  if (typeof content === "string") return message.reply(content).catch(() => null);
  return message.reply(content as Parameters<Message["reply"]>[0]).catch(() => null);
}

function canUseColor(tier: GuildPremiumTier): boolean {
  return tier >= COLOR_MIN_TIER;
}

function canUseIcon(guildTier: GuildPremiumTier, features: readonly string[]): boolean {
  return guildTier >= ICON_MIN_TIER || features.includes("ROLE_ICONS");
}

async function fetchBoosterRole(message: Message): Promise<Role | null> {
  if (!message.guild || !message.guildId) return null;
  const id = getBoosterRole(message.guildId, message.author.id);
  if (!id) return null;
  const role = message.guild.roles.cache.get(id) ?? (await message.guild.roles.fetch(id).catch(() => null));
  if (!role) {
    // Role was deleted manually — forget the stale link.
    deleteBoosterRole(message.guildId, message.author.id);
    return null;
  }
  return role;
}

async function downloadIcon(url: string): Promise<Buffer | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 256 * 1024) return null; // Discord role icon limit is 256KB
    return buf;
  } catch {
    return null;
  }
}

export async function handleBoosterRole(message: Message, args: string[]): Promise<void> {
  if (!message.guild || !message.guildId || !message.member) return;
  const guild = message.guild;
  const member = message.member;

  // Booster gate
  if (!member.premiumSince && !member.permissions.has(PermissionFlagsBits.ManageGuild)) {
    await reply(message, {
      embeds: [new EmbedBuilder().setColor(C.pink)
        .setTitle("Booster perk")
        .setDescription("`,br` is for **server boosters**. Boost the server to create your own custom role!")],
    });
    return;
  }

  // Bot capability gate
  const me = guild.members.me;
  if (!me?.permissions.has(PermissionFlagsBits.ManageRoles)) {
    await reply(message, "i need the **Manage Roles** permission to create your role.");
    return;
  }

  const tier = guild.premiumTier;
  const boosts = guild.premiumSubscriptionCount ?? 0;
  const sub = args[0]?.toLowerCase();

  const KNOWN = new Set(["create", "make", "name", "rename", "color", "colour", "icon", "delete", "remove", "info"]);

  // ── delete ────────────────────────────────────────────────────────────────
  if (sub === "delete" || sub === "remove") {
    const role = await fetchBoosterRole(message);
    if (!role) { await reply(message, "you don't have a booster role yet."); return; }
    try {
      await role.delete("Booster removed their custom role");
    } catch {
      await reply(message, "couldn't delete the role — my role may be too low in the list.");
      return;
    }
    deleteBoosterRole(message.guildId, message.author.id);
    await reply(message, { embeds: [new EmbedBuilder().setColor(C.red).setDescription("your booster role was deleted.")] });
    return;
  }

  // ── color ───────────────────────────────────────────────────────────────────
  if (sub === "color" || sub === "colour") {
    const role = await fetchBoosterRole(message);
    if (!role) { await reply(message, `create your role first with \`,br <name>\`.`); return; }
    if (!canUseColor(tier)) {
      await reply(message, {
        embeds: [new EmbedBuilder().setColor(C.pink).setTitle("Not enough boosts")
          .setDescription(`Custom role **colors** unlock at **Boost Level ${COLOR_MIN_TIER}**.\nThis server is **Level ${tier}** with **${boosts}** boost${boosts === 1 ? "" : "s"}.`)],
      });
      return;
    }
    const raw = args[1]?.replace(/^#/, "");
    if (!raw || !/^[0-9a-fA-F]{6}$/.test(raw)) {
      await reply(message, "usage: `,br color #RRGGBB`  (e.g. `,br color #ff7fff`)");
      return;
    }
    try {
      await role.setColor(parseInt(raw, 16));
    } catch {
      await reply(message, "couldn't set that color — my role may be too low in the list.");
      return;
    }
    await reply(message, { embeds: [new EmbedBuilder().setColor(parseInt(raw, 16)).setDescription(`your role color is now **#${raw.toUpperCase()}**.`)] });
    return;
  }

  // ── icon ──────────────────────────────────────────────────────────────────
  if (sub === "icon") {
    const role = await fetchBoosterRole(message);
    if (!role) { await reply(message, `create your role first with \`,br <name>\`.`); return; }
    if (!canUseIcon(tier, guild.features)) {
      await reply(message, {
        embeds: [new EmbedBuilder().setColor(C.pink).setTitle("Not enough boosts")
          .setDescription(`Role **icons** unlock at **Boost Level ${ICON_MIN_TIER}**.\nThis server is **Level ${tier}** with **${boosts}** boost${boosts === 1 ? "" : "s"}.`)],
      });
      return;
    }
    const attachment = message.attachments.first();
    const arg = args[1];
    const customEmoji = arg?.match(/^<(a)?:\w+:(\d+)>$/);
    try {
      if (attachment) {
        const buf = await downloadIcon(attachment.url);
        if (!buf) { await reply(message, "couldn't load that image (must be a PNG/JPG under 256KB)."); return; }
        await role.setIcon(buf);
      } else if (customEmoji) {
        const ext = customEmoji[1] ? "gif" : "png";
        const buf = await downloadIcon(`https://cdn.discordapp.com/emojis/${customEmoji[2]}.${ext}`);
        if (!buf) { await reply(message, "couldn't load that emoji as an icon."); return; }
        await role.setIcon(buf);
      } else if (arg) {
        // Unicode emoji icon
        await role.setUnicodeEmoji(arg);
      } else {
        await reply(message, "usage: `,br icon <emoji>`  or attach an image with the command.");
        return;
      }
    } catch {
      await reply(message, "couldn't set that icon — make sure it's a valid emoji or image.");
      return;
    }
    await reply(message, { embeds: [new EmbedBuilder().setColor(role.color || C.main).setDescription(`your role icon was updated.`)] });
    return;
  }

  // ── rename ──────────────────────────────────────────────────────────────────
  if (sub === "name" || sub === "rename") {
    const role = await fetchBoosterRole(message);
    if (!role) { await reply(message, `create your role first with \`,br <name>\`.`); return; }
    const name = args.slice(1).join(" ").trim();
    if (!name) { await reply(message, "usage: `,br name <new name>`"); return; }
    if (name.length > 100) { await reply(message, "role names must be 100 characters or fewer."); return; }
    try {
      await role.setName(name);
    } catch {
      await reply(message, "couldn't rename the role — my role may be too low in the list.");
      return;
    }
    await reply(message, { embeds: [new EmbedBuilder().setColor(role.color || C.main).setDescription(`your role is now named **${name}**.`)] });
    return;
  }

  // ── info ──────────────────────────────────────────────────────────────────
  if (sub === "info" || (!sub && (await fetchBoosterRole(message)))) {
    const role = await fetchBoosterRole(message);
    if (role) {
      await reply(message, {
        embeds: [new EmbedBuilder().setColor(role.color || C.main)
          .setTitle("your booster role")
          .setDescription(
            `**Role:** ${role}\n` +
            `**Color:** ${role.hexColor}\n\n` +
            `\`,br name <text>\` — rename\n` +
            `${canUseColor(tier) ? "" : "(locked) "}\`,br color #hex\` — set color\n` +
            `${canUseIcon(tier, guild.features) ? "" : "(locked) "}\`,br icon <emoji>\` — set icon\n` +
            `\`,br delete\` — remove the role`,
          )
          .setFooter({ text: `Server Boost Level ${tier} • ${boosts} boost${boosts === 1 ? "" : "s"}` })],
      });
      return;
    }
  }

  // ── create ──────────────────────────────────────────────────────────────────
  // Either `,br`, `,br create [name]`, or `,br <name>`.
  let existing = await fetchBoosterRole(message);
  if (existing) {
    await reply(message, `you already have a booster role: ${existing}. use \`,br name\`, \`,br color\`, \`,br icon\`, or \`,br delete\`.`);
    return;
  }

  const nameInput = (sub === "create" || sub === "make") ? args.slice(1).join(" ").trim() : args.join(" ").trim();
  const roleName = (nameInput && !KNOWN.has(nameInput.toLowerCase()) ? nameInput : `${message.author.username}`).slice(0, 100);

  let role: Role;
  try {
    role = await guild.roles.create({
      name: roleName,
      permissions: [], // no permissions — purely cosmetic
      mentionable: false,
      reason: `Booster custom role for ${message.author.tag}`,
    });
  } catch {
    await reply(message, "couldn't create the role — check that my role is high enough and i have **Manage Roles**.");
    return;
  }

  // Place it just below my highest role so the color/icon can show. Position is
  // best-effort and non-critical, so failures here are tolerated.
  const targetPos = Math.max(1, me.roles.highest.position - 1);
  await role.setPosition(targetPos).catch(() => null);

  // Assigning the role to the member IS critical — if it fails, clean up the
  // orphaned role and report the failure instead of claiming success.
  try {
    await member.roles.add(role);
  } catch {
    await role.delete("Cleanup: failed to assign booster role").catch(() => null);
    await reply(message, "created the role but couldn't assign it to you — check that my role is above it in **Server Settings → Roles**.");
    return;
  }
  setBoosterRole(message.guildId, message.author.id, role.id);

  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.green)
      .setTitle("Booster role created")
      .setDescription(
        `${role} is all yours (no permissions — purely cosmetic).\n\n` +
        `\`,br name <text>\` — rename it\n` +
        `${canUseColor(tier) ? "" : "(needs boosts) "}\`,br color #hex\` — set a color\n` +
        `${canUseIcon(tier, guild.features) ? "" : "(needs boosts) "}\`,br icon <emoji>\` — set an icon\n` +
        `\`,br delete\` — remove it`,
      )
      .setFooter({ text: `Server Boost Level ${tier} • ${boosts} boost${boosts === 1 ? "" : "s"}` })],
  });
}
