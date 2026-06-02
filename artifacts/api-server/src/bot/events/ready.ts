import { Events, Client, ActivityType } from "discord.js";
import { logger } from "../../lib/logger.js";

export const event = {
  name: Events.ClientReady,
  once: true,
  async execute(client: Client) {
    logger.info(`Logged in as ${client.user?.tag}`);
    client.user?.setPresence({
      activities: [{ name: "use /help | greed-like bot", type: ActivityType.Watching }],
      status: "online",
    });
  },
};
