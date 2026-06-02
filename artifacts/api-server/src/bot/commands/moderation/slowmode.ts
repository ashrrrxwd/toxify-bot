import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  TextChannel,
} from "discord.js";
import { Command, BotClient } from "../../types.js";

export const command: Command = {
  data: new SlashCommandBuilder()
    .setName("slowmode")
    .setDescription("Set slowmode for a channel")
    .addIntegerOption((opt) =>
      opt
        .setName("seconds")
        .setDescription("Slowmode in seconds (0 to disable, max 21600)")
        .setRequired(true)
        .setMinValue(0)
        .setMaxValue(21600)
    )
    .addChannelOption((opt) =>
      opt.setName("channel").setDescription("Channel to apply slowmode (defaults to current)")
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),
  async execute(interaction: ChatInputCommandInteraction) {
    const seconds = interaction.options.getInteger("seconds", true);
    const channel = (interaction.options.getChannel("channel") ?? interaction.channel) as TextChannel;

    await channel.setRateLimitPerUser(seconds);

    const msg =
      seconds === 0
        ? `Slowmode disabled in ${channel}.`
        : `Slowmode set to **${seconds}s** in ${channel}.`;

    await interaction.reply({ content: msg });
  },
};
