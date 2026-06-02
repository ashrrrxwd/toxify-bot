import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  PermissionFlagsBits,
} from "discord.js";
import { Command, BotClient } from "../../types.js";
import { getWarnings, removeWarning, clearWarnings } from "../../store.js";

export const command: Command = {
  data: new SlashCommandBuilder()
    .setName("warnings")
    .setDescription("Manage warnings")
    .addSubcommand((sub) =>
      sub
        .setName("list")
        .setDescription("List warnings for a user")
        .addUserOption((opt) =>
          opt.setName("user").setDescription("The user").setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName("remove")
        .setDescription("Remove a specific warning")
        .addUserOption((opt) =>
          opt.setName("user").setDescription("The user").setRequired(true)
        )
        .addStringOption((opt) =>
          opt.setName("id").setDescription("Warning ID").setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName("clear")
        .setDescription("Clear all warnings for a user")
        .addUserOption((opt) =>
          opt.setName("user").setDescription("The user").setRequired(true)
        )
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers) as any,
  async execute(interaction: ChatInputCommandInteraction) {
    const sub = interaction.options.getSubcommand();
    const target = interaction.options.getUser("user", true);

    if (!interaction.guildId) {
      await interaction.reply({ content: "Server only.", ephemeral: true });
      return;
    }

    if (sub === "list") {
      const warns = getWarnings(target.id, interaction.guildId);
      const embed = new EmbedBuilder()
        .setColor(0x3498db)
        .setTitle(`Warnings for ${target.tag}`)
        .setDescription(
          warns.length === 0
            ? "No warnings."
            : warns
                .map(
                  (w, i) =>
                    `**${i + 1}.** \`${w.id.slice(0, 8)}\` — ${w.reason}\n   by <@${w.moderatorId}> on ${w.createdAt.toLocaleDateString()}`
                )
                .join("\n\n")
        )
        .setFooter({ text: `Total: ${warns.length}` });
      await interaction.reply({ embeds: [embed] });
    } else if (sub === "remove") {
      const id = interaction.options.getString("id", true);
      const found = getWarnings(target.id, interaction.guildId).find((w) =>
        w.id.startsWith(id)
      );
      if (!found) {
        await interaction.reply({ content: "Warning not found.", ephemeral: true });
        return;
      }
      removeWarning(target.id, interaction.guildId, found.id);
      await interaction.reply({ content: `Removed warning \`${found.id.slice(0, 8)}\` from ${target.tag}.` });
    } else if (sub === "clear") {
      const count = clearWarnings(target.id, interaction.guildId);
      await interaction.reply({ content: `Cleared ${count} warning(s) from ${target.tag}.` });
    }
  },
};
