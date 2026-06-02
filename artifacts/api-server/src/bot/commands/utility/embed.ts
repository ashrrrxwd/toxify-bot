import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  PermissionFlagsBits,
  TextChannel,
} from "discord.js";
import { Command, BotClient } from "../../types.js";

export const command: Command = {
  data: new SlashCommandBuilder()
    .setName("embed")
    .setDescription("Create a custom embed message")
    .addStringOption((opt) =>
      opt.setName("title").setDescription("Embed title").setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName("description").setDescription("Embed description").setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName("color").setDescription("Hex color (e.g. #3498db)")
    )
    .addStringOption((opt) =>
      opt.setName("footer").setDescription("Footer text")
    )
    .addStringOption((opt) =>
      opt.setName("image").setDescription("Image URL")
    )
    .addChannelOption((opt) =>
      opt.setName("channel").setDescription("Channel to send to (defaults to current)")
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  async execute(interaction: ChatInputCommandInteraction) {
    const title = interaction.options.getString("title", true);
    const description = interaction.options.getString("description", true);
    const colorStr = interaction.options.getString("color");
    const footer = interaction.options.getString("footer");
    const image = interaction.options.getString("image");
    const channel = (interaction.options.getChannel("channel") ?? interaction.channel) as TextChannel;

    let color: number = 0x3498db;
    if (colorStr) {
      const parsed = parseInt(colorStr.replace("#", ""), 16);
      if (!isNaN(parsed)) color = parsed;
    }

    const embed = new EmbedBuilder()
      .setTitle(title)
      .setDescription(description)
      .setColor(color)
      .setTimestamp();

    if (footer) embed.setFooter({ text: footer });
    if (image) embed.setImage(image);

    await channel.send({ embeds: [embed] });
    await interaction.reply({ content: `Embed sent to ${channel}!`, ephemeral: true });
  },
};
