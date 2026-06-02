import { Events, Client, ActivityType, ChannelType, EmbedBuilder, TextChannel } from "discord.js";
import { logger } from "../../lib/logger.js";
import { addXP, getGuildSettings, setReminderCallback, reconcileActiveVoice } from "../store.js";

// ── Status rotation ───────────────────────────────────────────────────────

const STATUSES: { name: (guilds: number, users: number) => string; type: ActivityType }[] = [
  { name: (g) => `over ${g} servers`,       type: ActivityType.Watching  },
  { name: () => `,help`,                     type: ActivityType.Listening },
  { name: (_, u) => `${u} members`,         type: ActivityType.Watching  },
  { name: () => `toxify`,                    type: ActivityType.Playing   },
  { name: (g) => `,help  •  ${g} guilds`,   type: ActivityType.Listening },
];

let idx = 0;

// ── Voice XP tick (every 60 s) ────────────────────────────────────────────

async function tickVoiceXP(client: Client): Promise<void> {
  for (const [, guild] of client.guilds.cache) {
    const settings = getGuildSettings(guild.id);

    for (const [, channel] of guild.channels.cache) {
      if (channel.type !== ChannelType.GuildVoice) continue;

      const members = channel.members;
      // Count active (non-bot, non-deafened) members in this channel
      const activeMembers = members.filter(
        (m) => !m.user.bot && !m.voice.selfDeaf && !m.voice.serverDeaf && !m.voice.suppress,
      );
      if (activeMembers.size === 0) continue;

      // Solo = 10–15 XP/min  |  With others = 15–20 XP/min
      const isSocial = activeMembers.size > 1;

      for (const [, member] of activeMembers) {
        const base = isSocial ? 15 : 10;
        const xp = base + Math.floor(Math.random() * 6); // +0–5
        const result = addXP(member.id, guild.id, xp);

        if (result.leveledUp) {
          const destId = settings.levelUpChannelId;
          const dest = destId
            ? (guild.channels.cache.get(destId) as TextChannel | undefined)
            : (channel as unknown as TextChannel);

          if (dest) {
            const embed = new EmbedBuilder()
              .setColor(0x6c5ce7)
              .setAuthor({ name: `level up  —  ${member.user.username}`, iconURL: member.user.displayAvatarURL() })
              .setDescription(`${member} reached **level ${result.newLevel}**`)
              .setFooter({ text: "earned in voice" })
              .setTimestamp();
            await dest.send({ embeds: [embed] }).catch(() => null);
          }
        }
      }
    }
  }
}

// ── Event ─────────────────────────────────────────────────────────────────

export const event = {
  name: Events.ClientReady,
  once: true,
  async execute(client: Client) {
    logger.info(`Logged in as ${client.user?.tag}`);

    // Re-sync in-progress voice sessions with reality after a restart so voice
    // time keeps accruing for members already sitting in a channel.
    const present = new Map<string, string>();
    for (const [, guild] of client.guilds.cache) {
      for (const [, channel] of guild.channels.cache) {
        if (!channel.isVoiceBased()) continue; // includes Stage channels
        for (const [, member] of channel.members) {
          if (member.user.bot) continue;
          present.set(`${guild.id}:${member.id}`, channel.id);
        }
      }
    }
    reconcileActiveVoice(present);
    logger.info({ tracked: present.size }, "Voice sessions reconciled after startup");

    // Status rotation
    const rotate = () => {
      const s = STATUSES[idx % STATUSES.length];
      const g = client.guilds.cache.size;
      const u = client.guilds.cache.reduce((n, guild) => n + guild.memberCount, 0);
      client.user?.setPresence({ activities: [{ name: s.name(g, u), type: s.type }], status: "dnd" });
      idx++;
    };
    rotate();
    setInterval(rotate, 30_000);

    // Set up reminder delivery callback
    setReminderCallback(async (reminder) => {
      try {
        const ch = client.channels.cache.get(reminder.channelId) as TextChannel | undefined;
        if (ch) {
          await ch.send({
            content: `<@${reminder.userId}> reminder: **${reminder.message}**`,
          });
        }
      } catch (err) {
        logger.warn({ err }, "Failed to deliver reminder");
      }
    });

    // Voice XP tick — offset by 10 s so it doesn't fire at the same time as status rotation
    setTimeout(() => {
      tickVoiceXP(client).catch((err) => logger.warn({ err }, "Voice XP tick error"));
      setInterval(() => {
        tickVoiceXP(client).catch((err) => logger.warn({ err }, "Voice XP tick error"));
      }, 60_000);
    }, 10_000);
  },
};
