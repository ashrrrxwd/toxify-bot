import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  PermissionFlagsBits,
  TextChannel,
  GuildMember,
} from "discord.js";
import { Command, BotClient, Giveaway } from "../../types.js";
import { setGiveaway, getGiveaway, getActiveGiveaways } from "../../store.js";
import { logger } from "../../../lib/logger.js";

function parseDuration(str: string): number | null {
  const match = str.match(/^(\d+)(s|m|h|d)$/i);
  if (!match) return null;
  const val = parseInt(match[1]);
  const unit = match[2].toLowerCase();
  const mult: Record<string, number> = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return val * mult[unit];
}

function formatDuration(ms: number): string {
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const parts: string[] = [];
  if (d) parts.push(`${d}d`);
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  if (s) parts.push(`${s}s`);
  return parts.join(" ") || "0s";
}

export async function endGiveaway(
  client: BotClient,
  giveaway: Giveaway,
  reroll = false
): Promise<void> {
  try {
    const channel = client.channels.cache.get(giveaway.channelId) as TextChannel | undefined;
    if (!channel) return;

    const message = await channel.messages.fetch(giveaway.messageId).catch(() => null);
    if (!message) return;

    const reaction = message.reactions.cache.get("🎉");
    if (!reaction) {
      await channel.send("No one entered the giveaway!");
      return;
    }

    const users = await reaction.users.fetch();
    const eligible = users.filter((u) => !u.bot).map((u) => u.id);

    if (eligible.length === 0) {
      await channel.send("No eligible entries — no winners!");
      giveaway.ended = true;
      setGiveaway(giveaway);
      return;
    }

    const shuffled = [...eligible].sort(() => Math.random() - 0.5);
    const winnerIds = shuffled.slice(0, Math.min(giveaway.winners, shuffled.length));
    giveaway.winnerIds = winnerIds;
    giveaway.ended = !reroll;
    setGiveaway(giveaway);

    const winnersText = winnerIds.map((id) => `<@${id}>`).join(", ");

    const embed = new EmbedBuilder()
      .setColor(reroll ? 0x9b59b6 : 0xe91e63)
      .setTitle(`🎉 ${reroll ? "Giveaway Rerolled" : "Giveaway Ended"} — ${giveaway.prize}`)
      .setDescription(`**Winner(s):** ${winnersText}\n\nHosted by <@${giveaway.hostId}>`)
      .setTimestamp();

    await message.edit({ embeds: [embed] });
    await channel.send({
      content: `🎉 Congratulations ${winnersText}! You won **${giveaway.prize}**!`,
      embeds: [],
    });
  } catch (err) {
    logger.error({ err }, "Error ending giveaway");
  }
}

export const command: Command = {
  data: new SlashCommandBuilder()
    .setName("giveaway")
    .setDescription("Manage giveaways")
    .addSubcommand((sub) =>
      sub
        .setName("start")
        .setDescription("Start a new giveaway")
        .addStringOption((opt) =>
          opt.setName("duration").setDescription("Duration (e.g. 10m, 1h, 7d)").setRequired(true)
        )
        .addStringOption((opt) =>
          opt.setName("prize").setDescription("What are you giving away?").setRequired(true)
        )
        .addIntegerOption((opt) =>
          opt.setName("winners").setDescription("Number of winners").setMinValue(1).setMaxValue(20)
        )
        .addChannelOption((opt) =>
          opt.setName("channel").setDescription("Channel to post in (defaults to current)")
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName("end")
        .setDescription("End a giveaway early")
        .addStringOption((opt) =>
          opt.setName("messageid").setDescription("The giveaway message ID").setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName("reroll")
        .setDescription("Reroll winners for an ended giveaway")
        .addStringOption((opt) =>
          opt.setName("messageid").setDescription("The giveaway message ID").setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub.setName("list").setDescription("List active giveaways in this server")
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild) as any,

  async execute(interaction: ChatInputCommandInteraction, client: BotClient) {
    if (!interaction.guildId) return;
    const sub = interaction.options.getSubcommand();

    if (sub === "start") {
      const durationStr = interaction.options.getString("duration", true);
      const prize = interaction.options.getString("prize", true);
      const winners = interaction.options.getInteger("winners") ?? 1;
      const channel = (interaction.options.getChannel("channel") ?? interaction.channel) as TextChannel;

      const ms = parseDuration(durationStr);
      if (!ms || ms < 5000 || ms > 30 * 86400000) {
        await interaction.reply({ content: "Invalid duration. Use formats like `10m`, `1h`, `7d` (min 5s, max 30d).", ephemeral: true });
        return;
      }

      const endsAt = new Date(Date.now() + ms);

      const embed = new EmbedBuilder()
        .setColor(0xe91e63)
        .setTitle(`🎉 GIVEAWAY — ${prize}`)
        .setDescription(
          `React with 🎉 to enter!\n\n**Winners:** ${winners}\n**Ends:** <t:${Math.floor(endsAt.getTime() / 1000)}:R>\n**Hosted by:** ${interaction.user}`
        )
        .setFooter({ text: `Duration: ${formatDuration(ms)}` })
        .setTimestamp(endsAt);

      const msg = await channel.send({ embeds: [embed] });
      await msg.react("🎉");

      const giveaway: Giveaway = {
        messageId: msg.id,
        channelId: channel.id,
        guildId: interaction.guildId,
        hostId: interaction.user.id,
        prize,
        winners,
        endsAt,
        ended: false,
        winnerIds: [],
      };
      setGiveaway(giveaway);

      setTimeout(() => endGiveaway(client, giveaway), ms);

      await interaction.reply({ content: `Giveaway started in ${channel}! [Jump to it](${msg.url})`, ephemeral: true });

    } else if (sub === "end") {
      const messageId = interaction.options.getString("messageid", true);
      const giveaway = [...Array.from(interaction.guild?.channels.cache.values() ?? [])].reduce(
        (_acc: Giveaway | undefined, _ch) => undefined,
        undefined
      );

      const active = getActiveGiveaways(interaction.guildId);
      const found = active.find((g) => g.messageId === messageId);
      if (!found) {
        await interaction.reply({ content: "Giveaway not found or already ended.", ephemeral: true });
        return;
      }
      await endGiveaway(client, found);
      await interaction.reply({ content: "Giveaway ended!", ephemeral: true });

    } else if (sub === "reroll") {
      const messageId = interaction.options.getString("messageid", true);
      let found: Giveaway | undefined;
      for (const [, g] of Object.entries({})) void g;
      const allGiveaways: Giveaway[] = [];
      const active = getActiveGiveaways(interaction.guildId);
      for (const ch of interaction.guild?.channels.cache.values() ?? []) {
        const g = getGiveaway(ch.id, messageId);
        if (g) { found = g; break; }
      }
      if (!found) {
        await interaction.reply({ content: "Giveaway not found.", ephemeral: true });
        return;
      }
      found.ended = false;
      await endGiveaway(client, found, true);
      await interaction.reply({ content: "Giveaway rerolled!", ephemeral: true });

    } else if (sub === "list") {
      const active = getActiveGiveaways(interaction.guildId);
      if (active.length === 0) {
        await interaction.reply({ content: "No active giveaways.", ephemeral: true });
        return;
      }
      const embed = new EmbedBuilder()
        .setColor(0xe91e63)
        .setTitle("Active Giveaways")
        .setDescription(
          active
            .map(
              (g) =>
                `**${g.prize}** — <#${g.channelId}>\nEnds <t:${Math.floor(g.endsAt.getTime() / 1000)}:R> | ${g.winners} winner(s) | ID: \`${g.messageId}\``
            )
            .join("\n\n")
        );
      await interaction.reply({ embeds: [embed] });
    }
  },
};
