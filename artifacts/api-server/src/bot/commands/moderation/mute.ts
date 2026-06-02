import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  PermissionFlagsBits,
} from "discord.js";
import { Command, BotClient } from "../../types.js";

function parseDuration(str: string): number | null {
  const match = str.match(/^(\d+)(s|m|h|d)$/i);
  if (!match) return null;
  const val = parseInt(match[1]);
  const unit = match[2].toLowerCase();
  const mult: Record<string, number> = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return val * mult[unit];
}

export const command: Command = {
  data: new SlashCommandBuilder()
    .setName("mute")
    .setDescription("Timeout a member")
    .addUserOption((opt) =>
      opt.setName("user").setDescription("The user to mute").setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName("duration").setDescription("Duration (e.g. 10m, 1h, 7d)").setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName("reason").setDescription("Reason for the mute")
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),
  async execute(interaction: ChatInputCommandInteraction) {
    const target = interaction.options.getUser("user", true);
    const durationStr = interaction.options.getString("duration", true);
    const reason = interaction.options.getString("reason") ?? "No reason provided";

    const ms = parseDuration(durationStr);
    if (!ms || ms > 2419200000) {
      await interaction.reply({ content: "Invalid duration. Use formats like `10m`, `1h`, `7d` (max 28d).", ephemeral: true });
      return;
    }

    const member = await interaction.guild?.members.fetch(target.id).catch(() => null);
    if (!member) {
      await interaction.reply({ content: "User not found.", ephemeral: true });
      return;
    }

    await member.timeout(ms, `${interaction.user.tag}: ${reason}`);

    const embed = new EmbedBuilder()
      .setColor(0xf39c12)
      .setTitle("User Muted")
      .addFields(
        { name: "User", value: `${target.tag} (${target.id})`, inline: true },
        { name: "Duration", value: durationStr, inline: true },
        { name: "Moderator", value: interaction.user.tag, inline: true },
        { name: "Reason", value: reason }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
