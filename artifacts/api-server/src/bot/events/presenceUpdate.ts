import { Events, Presence } from "discord.js";
import { getGuildSettings } from "../store.js";
import { logger } from "../../lib/logger.js";

function statusHasVanity(presence: Presence, vanityUrl: string): boolean {
  const activities = presence.activities ?? [];
  for (const activity of activities) {
    const state = (activity.state ?? "").toLowerCase();
    const details = (activity.details ?? "").toLowerCase();
    if (
      state.includes(vanityUrl) ||
      details.includes(vanityUrl) ||
      state.includes(`discord.gg/${vanityUrl}`) ||
      state.includes(`discordapp.com/invite/${vanityUrl}`)
    ) {
      return true;
    }
  }
  return false;
}

export const event = {
  name: Events.PresenceUpdate,
  once: false,
  async execute(oldPresence: Presence | null, newPresence: Presence): Promise<void> {
    if (!newPresence.guild || !newPresence.userId) return;

    const settings = getGuildSettings(newPresence.guild.id);
    if (!settings.vanityUrl || !settings.vanityRoleId) return;

    try {
      const member = await newPresence.guild.members.fetch(newPresence.userId).catch(() => null);
      if (!member) return;

      const hasVanity = statusHasVanity(newPresence, settings.vanityUrl);
      const hasRole = member.roles.cache.has(settings.vanityRoleId);

      if (hasVanity && !hasRole) {
        await member.roles.add(settings.vanityRoleId);
        logger.info({ userId: member.id, guildId: newPresence.guild.id }, "Assigned vanity role");
      } else if (!hasVanity && hasRole) {
        await member.roles.remove(settings.vanityRoleId);
        logger.info({ userId: member.id, guildId: newPresence.guild.id }, "Removed vanity role");
      }
    } catch (err) {
      logger.warn({ err }, "Vanity role update failed");
    }
  },
};
