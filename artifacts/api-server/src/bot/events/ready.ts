import { Events, Client, ActivityType } from "discord.js";
import { logger } from "../../lib/logger.js";

const STATUSES: { name: (guilds: number, users: number) => string; type: ActivityType }[] = [
  { name: (g) => `over ${g} servers`,   type: ActivityType.Watching  },
  { name: () => `,help`,                 type: ActivityType.Listening },
  { name: (_, u) => `${u} members`,     type: ActivityType.Watching  },
  { name: () => `spite`,                 type: ActivityType.Playing   },
  { name: (g) => `,help  •  ${g} guilds`, type: ActivityType.Listening },
];

let idx = 0;

export const event = {
  name: Events.ClientReady,
  once: true,
  async execute(client: Client) {
    logger.info(`Logged in as ${client.user?.tag}`);

    const rotate = () => {
      const s = STATUSES[idx % STATUSES.length];
      const g = client.guilds.cache.size;
      const u = client.guilds.cache.reduce((n, guild) => n + guild.memberCount, 0);
      client.user?.setPresence({ activities: [{ name: s.name(g, u), type: s.type }], status: "dnd" });
      idx++;
    };

    rotate();
    setInterval(rotate, 30_000);
  },
};
