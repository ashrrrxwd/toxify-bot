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

      // "offline" covers both truly offline AND appear offline (invisible).
      // Discord bots cannot distinguish between them, so we never strip the
      // role when the status is offline — the user might just be appear offline
      // with the vanity still in their status.
      const isVisiblyOnline = newPresence.status !== "offline";

      if (hasVanity && !hasRole) {
        // Always grant the role when we can see the vanity.
        await member.roles.add(settings.vanityRoleId);
        logger.info({ userId: member.id, guildId: newPresence.guild.id }, "Assigned vanity role");
      } else if (!hasVanity && hasRole && isVisiblyOnline) {
        // Only remove if we can confirm they're visible (online/idle/dnd)
        // and the vanity is genuinely gone — not just hidden by appear offline.
        await member.roles.remove(settings.vanityRoleId);
        logger.info({ userId: member.id, guildId: newPresence.guild.id }, "Removed vanity role (vanity not in status)");
      }
    } catch (err) {
      logger.warn({ err }, "Vanity role update failed");
    }
  },
};
