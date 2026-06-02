import { Events, Client, ActivityType } from "discord.js";
import { logger } from "../../lib/logger.js";

const STATUSES = [
  { name: (n: number) => `,help  •  ${n} servers`, type: ActivityType.Watching },
  { name: () => "bleed.bot", type: ActivityType.Listening },
  { name: (n: number) => `over ${n} servers`, type: ActivityType.Watching },
  { name: () => ",help", type: ActivityType.Listening },
];

let statusIndex = 0;

export const event = {
  name: Events.ClientReady,
  once: true,
  async execute(client: Client) {
    logger.info(`Logged in as ${client.user?.tag}`);

    const rotate = () => {
      const s = STATUSES[statusIndex % STATUSES.length];
      const guildCount = client.guilds.cache.size;
      client.user?.setPresence({
        activities: [{ name: s.name(guildCount), type: s.type }],
        status: "dnd",
      });
      statusIndex++;
    };

    rotate();
    setInterval(rotate, 30_000);
  },
};
