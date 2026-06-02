import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
} from "discord.js";
import { Command, BotClient } from "../../types.js";

export const command: Command = {
  data: new SlashCommandBuilder()
    .setName("userinfo")
    .setDescription("Get information about a user")
    .addUserOption((opt) =>
      opt.setName("user").setDescription("User to look up (defaults to yourself)")
    ),
  async execute(interaction: ChatInputCommandInteraction) {
    const target = interaction.options.getUser("user") ?? interaction.user;
    const member = await interaction.guild?.members.fetch(target.id).catch(() => null);

    const roles = member?.roles.cache
      .filter((r) => r.id !== interaction.guildId)
      .map((r) => `<@&${r.id}>`)
      .join(", ") || "None";

    const embed = new EmbedBuilder()
      .setColor(0x3498db)
      .setTitle(`User Info — ${target.tag}`)
      .setThumbnail(target.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: "ID", value: target.id, inline: true },
        { name: "Bot", value: target.bot ? "Yes" : "No", inline: true },
        { name: "Account Created", value: `<t:${Math.floor(target.createdTimestamp / 1000)}:R>`, inline: true },
        { name: "Joined Server", value: member ? `<t:${Math.floor((member.joinedTimestamp ?? 0) / 1000)}:R>` : "N/A", inline: true },
        { name: "Nickname", value: member?.nickname ?? "None", inline: true },
        { name: `Roles (${member?.roles.cache.size ? member.roles.cache.size - 1 : 0})`, value: roles.length > 1024 ? roles.slice(0, 1020) + "..." : roles }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
