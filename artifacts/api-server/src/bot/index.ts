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
} from "discord.js";
import { BotClient, Command } from "./types.js";
import { logger } from "../lib/logger.js";

import { command as ban } from "./commands/moderation/ban.js";
import { command as kick } from "./commands/moderation/kick.js";
import { command as mute } from "./commands/moderation/mute.js";
import { command as unmute } from "./commands/moderation/unmute.js";
import { command as warn } from "./commands/moderation/warn.js";
import { command as warnings } from "./commands/moderation/warnings.js";
import { command as purge } from "./commands/moderation/purge.js";
import { command as unban } from "./commands/moderation/unban.js";
import { command as slowmode } from "./commands/moderation/slowmode.js";
import { command as lock } from "./commands/moderation/lock.js";
import { command as balance } from "./commands/economy/balance.js";
import { command as daily } from "./commands/economy/daily.js";
import { command as work } from "./commands/economy/work.js";
import { command as deposit } from "./commands/economy/deposit.js";
import { command as withdraw } from "./commands/economy/withdraw.js";
import { command as rob } from "./commands/economy/rob.js";
import { command as leaderboard } from "./commands/economy/leaderboard.js";
import { command as give } from "./commands/economy/give.js";
import { command as userinfo } from "./commands/utility/userinfo.js";
import { command as serverinfo } from "./commands/utility/serverinfo.js";
import { command as avatar } from "./commands/utility/avatar.js";
import { command as embed } from "./commands/utility/embed.js";
import { command as setup } from "./commands/utility/setup.js";
import { command as role } from "./commands/utility/role.js";
import { command as ping } from "./commands/utility/ping.js";
import { command as giveaway } from "./commands/utility/giveaway.js";
import { command as coinflip } from "./commands/fun/coinflip.js";
import { command as slots } from "./commands/fun/slots.js";
import { command as eightball } from "./commands/fun/8ball.js";
import { command as rps } from "./commands/fun/rps.js";

import { event as readyEvent } from "./events/ready.js";
import { event as interactionCreateEvent } from "./events/interactionCreate.js";
import { event as guildMemberAddEvent } from "./events/guildMemberAdd.js";
import { event as guildMemberRemoveEvent } from "./events/guildMemberRemove.js";
import { event as presenceUpdateEvent } from "./events/presenceUpdate.js";
import { event as voiceStateUpdateEvent } from "./events/voiceStateUpdate.js";
import { event as messageDeleteEvent } from "./events/messageDelete.js";
import { event as messageCreateEvent } from "./events/messageCreate.js";

const ALL_COMMANDS: Command[] = [
  ban, kick, mute, unmute, warn, warnings, purge, unban, slowmode, lock,
  balance, daily, work, deposit, withdraw, rob, leaderboard, give,
  userinfo, serverinfo, avatar, embed, setup, role, ping, giveaway,
  coinflip, slots, eightball, rps,
];

export function getAllCommands(): Command[] {
  return ALL_COMMANDS;
}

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
    ],
    partials: [Partials.GuildMember, Partials.Message],
  }) as BotClient;

  client.commands = new Collection<string, Command>();
  client.cooldowns = new Collection<string, Collection<string, number>>();

  for (const command of ALL_COMMANDS) {
    client.commands.set(command.data.name, command);
  }

  client.once(Events.ClientReady, (c) => readyEvent.execute(c));
  client.on(Events.GuildMemberAdd, (member: GuildMember) => guildMemberAddEvent.execute(member));
  client.on(Events.GuildMemberRemove, (member: GuildMember | PartialGuildMember) => guildMemberRemoveEvent.execute(member));
  client.on(Events.InteractionCreate, (interaction: Interaction) => interactionCreateEvent.execute(interaction, client));
  client.on(Events.PresenceUpdate, (oldPresence: Presence | null, newPresence: Presence) => presenceUpdateEvent.execute(oldPresence, newPresence));
  client.on(Events.VoiceStateUpdate, (oldState: VoiceState, newState: VoiceState) => voiceStateUpdateEvent.execute(oldState, newState));
  client.on(Events.MessageDelete, (message: Message | PartialMessage) => messageDeleteEvent.execute(message));
  client.on(Events.MessageCreate, (message: Message) => messageCreateEvent.execute(message));

  return client;
}
