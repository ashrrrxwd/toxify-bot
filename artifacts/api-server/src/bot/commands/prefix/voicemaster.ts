import {
  Message,
  ChannelType,
  PermissionFlagsBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  TextChannel,
} from "discord.js";
import { getGuildSettings, setGuildSettings } from "../../store.js";

function reply(message: Message, content: string | object) {
  if (typeof content === "string") return message.reply({ content });
  return message.reply(content as Parameters<Message["reply"]>[0]);
}

// ── Interface embed ────────────────────────────────────────────────────────

export function buildInterfaceEmbed(): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setAuthor({ name: "Voice Master" })
    .setDescription(
      "## 🎙️ Voice Master\n" +
      "Join <#> (**➕ Join to Create**) to instantly spin up your own private voice channel.\n\n" +
      "Once you're inside, use the controls below to manage it.\n\n" +
      "┌────────────────────────────────────┐\n" +
      "│  🔒 **Lock** — prevent new joins    │\n" +
      "│  🔓 **Unlock** — allow joins again  │\n" +
      "│  👻 **Hide** — invisible in list     │\n" +
      "│  👁️ **Reveal** — visible again       │\n" +
      "│  👥 **Limit** — set member cap       │\n" +
      "│  ✏️ **Rename** — change channel name │\n" +
      "│  ✂️ **Kick** — remove someone        │\n" +
      "│  ⛔ **Ban** — ban from your VC       │\n" +
      "│  ✅ **Unban** — lift a VC ban         │\n" +
      "│  👑 **Claim** — take an empty VC     │\n" +
      "└────────────────────────────────────┘",
    )
    .setFooter({ text: "Only the channel owner can use these controls • Channels auto-delete when empty" });
}

export function buildInterfaceRows(): ActionRowBuilder<ButtonBuilder>[] {
  const row1 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId("vm_lock").setEmoji("🔒").setLabel("Lock").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("vm_unlock").setEmoji("🔓").setLabel("Unlock").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("vm_hide").setEmoji("👻").setLabel("Hide").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("vm_show").setEmoji("👁️").setLabel("Reveal").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("vm_limit").setEmoji("👥").setLabel("Limit").setStyle(ButtonStyle.Secondary),
  );
  const row2 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId("vm_rename").setEmoji("✏️").setLabel("Rename").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("vm_kick").setEmoji("✂️").setLabel("Kick").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("vm_ban").setEmoji("⛔").setLabel("Ban").setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId("vm_unban").setEmoji("✅").setLabel("Unban").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId("vm_claim").setEmoji("👑").setLabel("Claim").setStyle(ButtonStyle.Primary),
  );
  return [row1, row2];
}

// ── Command handler ────────────────────────────────────────────────────────

export async function handleVoicemaster(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
    await reply(message, "you need **Manage Server** permission."); return;
  }
  if (!message.guild || !message.guildId) return;

  const sub = args[0]?.toLowerCase();

  if (!sub || sub === "setup") {
    await runVoicemasterSetup(message);
    return;
  }

  if (sub === "reset") {
    await runVoicemasterSetup(message);
    return;
  }

  await reply(message, "usage: `,voicemaster setup` — auto-creates the full VoiceMaster setup");
}

async function runVoicemasterSetup(message: Message): Promise<void> {
  if (!message.guild || !message.guildId) return;
  const guild = message.guild;

  const statusMsg = await message.reply("⏳ Setting up VoiceMaster, please wait…");

  try {
    const category = await guild.channels.create({
      name: "Voice Channels",
      type: ChannelType.GuildCategory,
    });

    const joinChannel = await guild.channels.create({
      name: "➕ Join to Create",
      type: ChannelType.GuildVoice,
      parent: category.id,
    });

    const interfaceChannel = (await guild.channels.create({
      name: "🎛︱vc-interface",
      type: ChannelType.GuildText,
      parent: category.id,
      topic: "Use the buttons to manage your voice channel.",
      permissionOverwrites: [
        {
          id: guild.roles.everyone.id,
          deny: [PermissionFlagsBits.SendMessages],
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
        },
      ],
    })) as TextChannel;

    const embed = buildInterfaceEmbed();
    const descWithChannel = embed.data.description?.replace(
      "<#>",
      `<#${joinChannel.id}>`,
    ) ?? embed.data.description ?? "";
    embed.setDescription(descWithChannel);

    await interfaceChannel.send({
      embeds: [embed],
      components: buildInterfaceRows(),
    });

    setGuildSettings(message.guildId, {
      voicemasterChannelId: joinChannel.id,
      voicemasterCategoryId: category.id,
      voicemasterInterfaceChannelId: interfaceChannel.id,
    });

    await statusMsg.edit({
      embeds: [new EmbedBuilder()
        .setColor(0x57f287)
        .setTitle("✅ VoiceMaster Ready")
        .setDescription(
          `Your VoiceMaster system is live!\n\n` +
          `📁 **Category:** Voice Channels\n` +
          `🎤 **Join channel:** <#${joinChannel.id}>\n` +
          `🎛️ **Interface:** ${interfaceChannel}\n\n` +
          `Members who join **➕ Join to Create** will automatically get their own temporary voice channel.`,
        )
        .setFooter({ text: "Channels are deleted automatically when everyone leaves." })],
    });
  } catch (err) {
    await statusMsg.edit("❌ Setup failed. Make sure I have **Manage Channels** permission!").catch(() => null);
  }
}
