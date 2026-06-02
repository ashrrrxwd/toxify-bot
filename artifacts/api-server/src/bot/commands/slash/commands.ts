import { ChatInputCommandInteraction, EmbedBuilder, SlashCommandBuilder } from "discord.js";
import { getGuildSettings } from "../../store.js";

export const data = new SlashCommandBuilder()
  .setName("commands")
  .setDescription("Show all available bot commands");

export const dataAlias = new SlashCommandBuilder()
  .setName("cmds")
  .setDescription("Show all available bot commands");

export async function execute(interaction: ChatInputCommandInteraction): Promise<void> {
  const prefix = interaction.guildId ? getGuildSettings(interaction.guildId).prefix : ",";

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle("📋 All Commands")
    .setDescription(`All commands use the \`${prefix}\` prefix. Type \`${prefix}help\` anytime to see this list.`)
    .addFields(
      {
        name: "🛡️ Moderation",
        value: [
          `\`${prefix}ban\` \`${prefix}kick\` \`${prefix}mute\` \`${prefix}unmute\``,
          `\`${prefix}warn\` \`${prefix}warnings\` \`${prefix}purge\``,
          `\`${prefix}unban\` \`${prefix}slowmode\` \`${prefix}lock\` \`${prefix}unlock\``,
        ].join("\n"),
      },
      {
        name: "💰 Economy",
        value: [
          `\`${prefix}balance\` \`${prefix}daily\` \`${prefix}work\``,
          `\`${prefix}deposit\` \`${prefix}withdraw\` \`${prefix}rob\``,
          `\`${prefix}leaderboard\` \`${prefix}give\``,
        ].join("\n"),
      },
      {
        name: "🎮 Fun",
        value: `\`${prefix}coinflip\` \`${prefix}slots\` \`${prefix}8ball\` \`${prefix}rps\``,
      },
      {
        name: "🎉 Giveaway",
        value: [
          `\`${prefix}gstart\` — start a giveaway`,
          `\`${prefix}gend\` — end a giveaway early`,
          `\`${prefix}greroll\` — reroll winners`,
          `\`${prefix}glist\` — list active giveaways`,
        ].join("\n"),
      },
      {
        name: "⭐ Leveling",
        value: `\`${prefix}rank\` \`${prefix}xplb\``,
      },
      {
        name: "📊 Stats",
        value: [
          `\`${prefix}stats [@user]\` — user stats (messages, voice, XP)`,
          `\`${prefix}su [@user]\` — same as stats`,
          `\`${prefix}sstats\` — server stats`,
        ].join("\n"),
      },
      {
        name: "🔧 Utility",
        value: [
          `\`${prefix}userinfo\` \`${prefix}serverinfo\` \`${prefix}avatar\``,
          `\`${prefix}ping\` \`${prefix}snipe\` \`${prefix}embed\` \`${prefix}role\``,
          `\`${prefix}setup\` — configure bot settings`,
        ].join("\n"),
      },
    )
    .setFooter({ text: `Prefix: ${prefix}  •  Use ${prefix}help for the same list` })
    .setTimestamp();

  await interaction.reply({ embeds: [embed], ephemeral: true });
}
