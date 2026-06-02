import { REST, Routes } from "discord.js";
import { logger } from "../lib/logger.js";
import { getAllCommands } from "./index.js";

export async function deployCommands(clientId: string, token: string) {
  const commands = getAllCommands();
  const rest = new REST({ version: "10" }).setToken(token);

  try {
    logger.info(`Deploying ${commands.length} slash commands globally...`);
    await rest.put(Routes.applicationCommands(clientId), {
      body: commands.map((c) => c.data.toJSON()),
    });
    logger.info("Slash commands deployed successfully.");
  } catch (err) {
    logger.error({ err }, "Failed to deploy slash commands");
  }
}
