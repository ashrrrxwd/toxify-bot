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
    .setName("purge")
    .setDescription("Bulk delete messages")
    .addIntegerOption((opt) =>
      opt
        .setName("amount")
        .setDescription("Number of messages to delete (1-100)")
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(100)
    )
    .addUserOption((opt) =>
      opt.setName("user").setDescription("Only delete messages from this user")
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  async execute(interaction: ChatInputCommandInteraction) {
    const amount = interaction.options.getInteger("amount", true);
    const filterUser = interaction.options.getUser("user");
    const channel = interaction.channel as TextChannel;

    await interaction.deferReply({ ephemeral: true });

    let messages = await channel.messages.fetch({ limit: 100 });
    if (filterUser) {
      messages = messages.filter((m) => m.author.id === filterUser.id);
    }
    const toDelete = [...messages.values()].slice(0, amount);

    const deleted = await channel.bulkDelete(toDelete, true);

    await interaction.editReply({
      content: `Deleted ${deleted.size} message(s)${filterUser ? ` from ${filterUser.tag}` : ""}.`,
    });
  },
};
