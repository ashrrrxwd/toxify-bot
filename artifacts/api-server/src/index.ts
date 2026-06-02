import app from "./app.js";
import { logger } from "./lib/logger.js";
import { createBot } from "./bot/index.js";
import { deployCommands } from "./bot/deploy-commands.js";
import { loadState, startPersistence } from "./bot/persistence.js";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error("PORT environment variable is required but was not provided.");
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const DISCORD_TOKEN = process.env["DISCORD_TOKEN"];
const DISCORD_CLIENT_ID = process.env["DISCORD_CLIENT_ID"];

if (!DISCORD_TOKEN) {
  throw new Error("DISCORD_TOKEN environment variable is required.");
}
if (!DISCORD_CLIENT_ID) {
  throw new Error("DISCORD_CLIENT_ID environment variable is required.");
}

app.listen(port, async (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }
  logger.info({ port }, "Server listening");
});

async function startBot() {
  await deployCommands(DISCORD_CLIENT_ID!, DISCORD_TOKEN!);
  await loadState();
  const client = createBot();
  await client.login(DISCORD_TOKEN!);
  startPersistence();
}

startBot().catch((err) => {
  logger.error({ err }, "Failed to start Discord bot");
  process.exit(1);
});
