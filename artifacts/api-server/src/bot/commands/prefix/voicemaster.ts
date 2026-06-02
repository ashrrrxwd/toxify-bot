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

export function buildInterfaceEmbed(): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle("🎤 VoiceMaster")
    .setDescription(
      "Join **➕ Join to Create** to instantly get your own private voice channel!\n\n" +
      "Once you're in your channel, use the buttons below to manage it."
    )
    .addFields(
      { name: "🔒 Lock", value: "Stop others from joining", inline: true },
      { name: "🔓 Unlock", value: "Allow others to join", inline: true },
      { name: "👁️ Hide", value: "Hide from the channel list", inline: true },
      { name: "👁 Show", value: "Make visible again", inline: true },
      { name: "✏️ Rename", value: "Change the channel name", inline: true },
      { name: "👥 Limit", value: "Set a member cap (0 = unlimited)", inline: true },
      { name: "👢 Kick", value: "Remove someone from your channel", inline: true },
    )
    .setFooter({ text: "Only the channel owner can use these controls" });
}

export function buildInterfaceRows(): ActionRowBuilder<ButtonBuilder>[] {
  const row1 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId("vm_lock").setEmoji("🔒").setLabel("Lock").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("vm_unlock").setEmoji("🔓").setLabel("Unlock").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("vm_hide").setEmoji("👁️").setLabel("Hide").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("vm_show").setLabel("Show").setStyle(ButtonStyle.Secondary),
  );
  const row2 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId("vm_rename").setEmoji("✏️").setLabel("Rename").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("vm_limit").setEmoji("👥").setLabel("Limit").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("vm_kick").setEmoji("👢").setLabel("Kick").setStyle(ButtonStyle.Danger),
  );
  return [row1, row2];
}

export async function handleVoicemaster(message: Message, args: string[]): Promise<void> {
  if (!message.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
    await reply(message, "❌ You need **Manage Server** permission."); return;
  }
  if (!message.guild || !message.guildId) return;

  const sub = args[0]?.toLowerCase();

  if (!sub || sub === "setup") {
    await runVoicemasterSetup(message);
    return;
  }

  if (sub === "reset") {
    await reply(message, "⏳ Resetting VoiceMaster...").then(async (m) => {
      await runVoicemasterSetup(message);
      await m.delete().catch(() => null);
    });
    return;
  }

  await reply(message, "Usage: `,voicemaster setup` — auto-creates the full VoiceMaster setup");
}

async function runVoicemasterSetup(message: Message): Promise<void> {
  if (!message.guild || !message.guildId) return;
  const guild = message.guild;

  const statusMsg = await message.reply("⏳ Setting up VoiceMaster, please wait...");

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
      topic: "VoiceMaster controls — join ➕ Join to Create to get your own voice channel!",
      permissionOverwrites: [
        {
          id: guild.roles.everyone.id,
          deny: [PermissionFlagsBits.SendMessages],
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
        },
      ],
    })) as TextChannel;

    await interfaceChannel.send({
      embeds: [buildInterfaceEmbed()],
      components: buildInterfaceRows(),
    });

    setGuildSettings(message.guildId, {
      voicemasterChannelId: joinChannel.id,
      voicemasterCategoryId: category.id,
      voicemasterInterfaceChannelId: interfaceChannel.id,
    });

    await statusMsg.edit(
      `✅ **VoiceMaster is ready!**\n\n` +
      `📁 Category: **Voice Channels**\n` +
      `🎤 Join channel: **➕ Join to Create**\n` +
      `🎛️ Interface: ${interfaceChannel}\n\n` +
      `Users who join the voice channel will instantly get their own temporary channel!`
    );
  } catch (err) {
    await statusMsg.edit(
      "❌ Failed to set up VoiceMaster. Make sure I have **Manage Channels** permission!"
    ).catch(() => null);
  }
}
