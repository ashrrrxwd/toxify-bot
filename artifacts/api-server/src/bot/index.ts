import {
  Client,
  Collection,
  GatewayIntentBits,
  Partials,
  Events,
  GuildMember,
  PartialGuildMember,
  Interaction,
  Message,
  PartialMessage,
  Presence,
  VoiceState,
  MessageReaction,
  PartialMessageReaction,
  User,
  PartialUser,
} from "discord.js";
import { BotClient, Command } from "./types.js";
import { setClient } from "./client.js";
import { logger } from "../lib/logger.js";

import { event as readyEvent } from "./events/ready.js";
import { event as interactionCreateEvent } from "./events/interactionCreate.js";
import { event as guildMemberAddEvent } from "./events/guildMemberAdd.js";
import { event as guildMemberRemoveEvent } from "./events/guildMemberRemove.js";
import { event as presenceUpdateEvent } from "./events/presenceUpdate.js";
import { event as voiceStateUpdateEvent } from "./events/voiceStateUpdate.js";
import { event as messageDeleteEvent } from "./events/messageDelete.js";
import { event as messageCreateEvent } from "./events/messageCreate.js";
import { event as messageUpdateEvent } from "./events/messageUpdate.js";
import { event as messageReactionAddEvent } from "./events/messageReactionAdd.js";

export function createBot(): BotClient {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.GuildModeration,
      GatewayIntentBits.GuildPresences,
      GatewayIntentBits.GuildVoiceStates,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.GuildMessageReactions,
    ],
    partials: [Partials.GuildMember, Partials.Message, Partials.Channel, Partials.Reaction],
  }) as BotClient;

  client.commands = new Collection<string, Command>();
  client.cooldowns = new Collection<string, Collection<string, number>>();

  setClient(client);

  client.once(Events.ClientReady, (c) => readyEvent.execute(c));
  client.on(Events.GuildMemberAdd, (member: GuildMember) => guildMemberAddEvent.execute(member));
  client.on(Events.GuildMemberRemove, (member: GuildMember | PartialGuildMember) => guildMemberRemoveEvent.execute(member));
  client.on(Events.InteractionCreate, (interaction: Interaction) => interactionCreateEvent.execute(interaction));
  client.on(Events.PresenceUpdate, (old: Presence | null, next: Presence) => presenceUpdateEvent.execute(old, next));
  client.on(Events.VoiceStateUpdate, (old: VoiceState, next: VoiceState) => voiceStateUpdateEvent.execute(old, next));
  client.on(Events.MessageDelete, (msg: Message | PartialMessage) => messageDeleteEvent.execute(msg));
  client.on(Events.MessageCreate, (msg: Message) => messageCreateEvent.execute(msg));
  client.on(Events.MessageUpdate, (oldMsg: Message | PartialMessage, newMsg: Message | PartialMessage) => messageUpdateEvent.execute(oldMsg, newMsg));
  client.on(Events.MessageReactionAdd, (reaction: MessageReaction | PartialMessageReaction, user: User | PartialUser) => messageReactionAddEvent.execute(reaction, user));

  return client;
}
