import { Events, Interaction, Collection } from "discord.js";
import { BotClient } from "../types.js";
import { logger } from "../../lib/logger.js";

export const event = {
  name: Events.InteractionCreate,
  once: false,
  async execute(interaction: Interaction, client: BotClient): Promise<void> {
    if (!interaction.isChatInputCommand()) return;

    const command = client.commands.get(interaction.commandName);
    if (!command) {
      await interaction.reply({ content: "Unknown command.", ephemeral: true });
      return;
    }

    if (!client.cooldowns.has(command.data.name)) {
      client.cooldowns.set(command.data.name, new Collection());
    }
    const now = Date.now();
    const timestamps = client.cooldowns.get(command.data.name)!;
    const cooldownMs = (command.cooldown ?? 3) * 1000;

    if (timestamps.has(interaction.user.id)) {
      const expiry = timestamps.get(interaction.user.id)! + cooldownMs;
      if (now < expiry) {
        const remaining = ((expiry - now) / 1000).toFixed(1);
        await interaction.reply({
          content: `Please wait **${remaining}s** before using \`/${command.data.name}\` again.`,
          ephemeral: true,
        });
        return;
      }
    }
    timestamps.set(interaction.user.id, now);
    setTimeout(() => timestamps.delete(interaction.user.id), cooldownMs);

    try {
      await command.execute(interaction, client);
    } catch (err) {
      logger.error({ err, command: interaction.commandName }, "Command execution error");
      const msg = { content: "There was an error executing this command.", ephemeral: true };
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(msg);
      } else {
        await interaction.reply(msg);
      }
    }
  },
};
