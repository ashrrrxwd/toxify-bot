import { BotClient } from "./types.js";

let _client: BotClient;

export function setClient(client: BotClient): void {
  _client = client;
}

export function getClient(): BotClient {
  return _client;
}
