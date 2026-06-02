import { Events, Interaction } from "discord.js";
import { execute as executeCommands } from "../commands/slash/commands.js";
import { logger } from "../../lib/logger.js";

export const event = {
  name: Events.InteractionCreate,
  once: false,
  async execute(interaction: Interaction): Promise<void> {
    if (!interaction.isChatInputCommand()) return;
    if (interaction.commandName !== "commands" && interaction.commandName !== "cmds") return;

    try {
      await executeCommands(interaction);
    } catch (err) {
      logger.error({ err }, "/commands error");
      const msg = { content: "An error occurred.", ephemeral: true };
      if (interaction.replied || interaction.deferred) await interaction.followUp(msg);
      else await interaction.reply(msg);
    }
  },
};
