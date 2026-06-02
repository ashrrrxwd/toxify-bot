import {
  Client,
  Collection,
  ChatInputCommandInteraction,
  SlashCommandBuilder,
  PermissionResolvable,
  SlashCommandOptionsOnlyBuilder,
  SlashCommandSubcommandsOnlyBuilder,
} from "discord.js";

export interface Command {
  data: SlashCommandBuilder | SlashCommandOptionsOnlyBuilder | SlashCommandSubcommandsOnlyBuilder | Omit<SlashCommandBuilder, "addSubcommand" | "addSubcommandGroup">;
  execute: (interaction: ChatInputCommandInteraction, client: BotClient) => Promise<void>;
  cooldown?: number;
  permissions?: PermissionResolvable[];
}

export interface BotClient extends Client {
  commands: Collection<string, Command>;
  cooldowns: Collection<string, Collection<string, number>>;
}

export interface GuildSettings {
  guildId: string;
  prefix: string;
  welcomeChannelId?: string;
  welcomeMessage?: string;
  goodbyeChannelId?: string;
  goodbyeMessage?: string;
  autoRoleId?: string;
  modLogChannelId?: string;
  muteRoleId?: string;
  vanityUrl?: string;
  vanityRoleId?: string;
  voicemasterChannelId?: string;
  voicemasterCategoryId?: string;
  voicemasterInterfaceChannelId?: string;
  levelUpChannelId?: string;
}

export interface EconomyUser {
  userId: string;
  guildId: string;
  balance: number;
  bank: number;
  lastDaily?: Date;
  lastWork?: Date;
  lastRob?: Date;
}

export interface Warning {
  id: string;
  userId: string;
  guildId: string;
  moderatorId: string;
  reason: string;
  createdAt: Date;
}

export interface Giveaway {
  messageId: string;
  channelId: string;
  guildId: string;
  hostId: string;
  prize: string;
  winners: number;
  endsAt: Date;
  ended: boolean;
  winnerIds: string[];
}

export interface SnipedMessage {
  content: string;
  authorTag: string;
  authorAvatar: string;
  deletedAt: Date;
}

export interface UserXP {
  userId: string;
  guildId: string;
  xp: number;
  level: number;
}

export interface MessageStat {
  timestamp: number;
  channelId: string;
}

export interface VoiceSession {
  startTime: number;
  endTime: number;
  durationMs: number;
  channelId: string;
}
