import { REST, Routes, SlashCommandBuilder } from "discord.js";
import { logger } from "../lib/logger.js";

export async function deployCommands(clientId: string, token: string): Promise<void> {
  const commands = [
    new SlashCommandBuilder().setName("commands").setDescription("Show all available bot commands").toJSON(),
    new SlashCommandBuilder().setName("cmds").setDescription("Show all available bot commands").toJSON(),
  ];

  const rest = new REST({ version: "10" }).setToken(token);
  try {
    logger.info("Deploying /commands and /cmds slash commands...");
    await rest.put(Routes.applicationCommands(clientId), { body: commands });
    logger.info("Slash commands deployed successfully.");
  } catch (err) {
    logger.error({ err }, "Failed to deploy slash commands");
  }
}
