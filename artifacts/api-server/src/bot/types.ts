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
