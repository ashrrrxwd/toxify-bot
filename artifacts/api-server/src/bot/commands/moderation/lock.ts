import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  TextChannel,
} from "discord.js";
import { Command, BotClient } from "../../types.js";

export const command: Command = {
  data: new SlashCommandBuilder()
    .setName("lock")
    .setDescription("Lock or unlock a channel")
    .addSubcommand((sub) =>
      sub
        .setName("channel")
        .setDescription("Lock a channel (prevent members from sending messages)")
        .addChannelOption((opt) =>
          opt.setName("channel").setDescription("Channel to lock (defaults to current)")
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName("unlock")
        .setDescription("Unlock a channel")
        .addChannelOption((opt) =>
          opt.setName("channel").setDescription("Channel to unlock (defaults to current)")
        )
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels) as any,
  async execute(interaction: ChatInputCommandInteraction) {
    const sub = interaction.options.getSubcommand();
    const channel = (interaction.options.getChannel("channel") ?? interaction.channel) as TextChannel;
    const everyone = interaction.guild?.roles.everyone;

    if (!everyone) {
      await interaction.reply({ content: "Could not find the everyone role.", ephemeral: true });
      return;
    }

    if (sub === "channel") {
      await channel.permissionOverwrites.edit(everyone, { SendMessages: false });
      await interaction.reply({ content: `🔒 ${channel} has been locked.` });
    } else {
      await channel.permissionOverwrites.edit(everyone, { SendMessages: null });
      await interaction.reply({ content: `🔓 ${channel} has been unlocked.` });
    }
  },
};
