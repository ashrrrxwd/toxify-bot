import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  PermissionFlagsBits,
} from "discord.js";
import { Command, BotClient } from "../../types.js";

export const command: Command = {
  data: new SlashCommandBuilder()
    .setName("role")
    .setDescription("Add or remove a role from a member")
    .addSubcommand((sub) =>
      sub
        .setName("add")
        .setDescription("Add a role to a member")
        .addUserOption((opt) =>
          opt.setName("user").setDescription("Target user").setRequired(true)
        )
        .addRoleOption((opt) =>
          opt.setName("role").setDescription("Role to add").setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName("remove")
        .setDescription("Remove a role from a member")
        .addUserOption((opt) =>
          opt.setName("user").setDescription("Target user").setRequired(true)
        )
        .addRoleOption((opt) =>
          opt.setName("role").setDescription("Role to remove").setRequired(true)
        )
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles) as any,
  async execute(interaction: ChatInputCommandInteraction) {
    const sub = interaction.options.getSubcommand();
    const target = interaction.options.getUser("user", true);
    const role = interaction.options.getRole("role", true);

    const member = await interaction.guild?.members.fetch(target.id).catch(() => null);
    if (!member) {
      await interaction.reply({ content: "User not found.", ephemeral: true });
      return;
    }

    if (sub === "add") {
      await member.roles.add(role.id);
      await interaction.reply({ content: `Added <@&${role.id}> to ${target.username}.` });
    } else {
      await member.roles.remove(role.id);
      await interaction.reply({ content: `Removed <@&${role.id}> from ${target.username}.` });
    }
  },
};
