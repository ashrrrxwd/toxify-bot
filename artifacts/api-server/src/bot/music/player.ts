import {
  AudioPlayerStatus, createAudioResource, StreamType, VoiceConnectionStatus, entersState,
} from "@discordjs/voice";
import { EmbedBuilder, TextChannel } from "discord.js";
import { GuildQueue, deleteQueue } from "./queue.js";
import { getAudioStream } from "./ytdlp.js";
import { logger } from "../../lib/logger.js";

export async function playNext(queue: GuildQueue, guild: { id: string; channels: { cache: Map<string, any> } }): Promise<void> {
  // Serialize advancement: both `Idle` and `error` events can fire for a single
  // failure, and external callers (skip/stop) may overlap. Without this guard a
  // stale invocation could SIGKILL a freshly-started process, causing tracks to
  // "start then immediately stop".
  if (queue.isAdvancing) return;
  queue.isAdvancing = true;
  try {
    await advance(queue, guild);
  } finally {
    queue.isAdvancing = false;
  }
}

async function advance(queue: GuildQueue, guild: { id: string; channels: { cache: Map<string, any> } }): Promise<void> {
  // Kill any leftover streaming process from the previous track.
  try { queue.currentProc?.kill("SIGKILL"); } catch { /* ignore */ }
  queue.currentProc = null;

  if (queue.loop === "track" && queue.current) {
    queue.tracks.unshift(queue.current);
  } else if (queue.loop === "queue" && queue.current) {
    queue.tracks.push(queue.current);
  }

  // Loop so that a failed track is skipped without re-entering playNext.
  while (true) {
    const next = queue.tracks.shift();
    if (!next) {
      queue.current = null;
      setTimeout(() => {
        if (!queue.current && queue.tracks.length === 0) deleteQueue(queue.guildId);
      }, 5 * 60 * 1000);
      const textCh = guild.channels.cache.get(queue.textChannelId) as TextChannel | undefined;
      if (textCh) await textCh.send({ embeds: [new EmbedBuilder().setColor(0x2b2d31).setDescription("queue finished.")] }).catch(() => null);
      return;
    }

    queue.current = next;

    try {
      const { stream, proc } = getAudioStream(next.url);
      queue.currentProc = proc;
      proc.on("error", (err) => logger.warn({ err, url: next.url }, "yt-dlp process error"));
      // Clear the tracked proc once it exits so a later advance never kills a
      // stale/already-dead pid (or a different track's freshly-started proc).
      proc.on("close", () => { if (queue.currentProc === proc) queue.currentProc = null; });
      stream.on("error", (err) => logger.warn({ err, url: next.url }, "yt-dlp stream error"));
      const resource = createAudioResource(stream, {
        inputType: StreamType.Arbitrary,
        inlineVolume: true,
      });
      resource.volume?.setVolume(queue.volume / 100);
      queue.player.play(resource);

      const textCh = guild.channels.cache.get(queue.textChannelId) as TextChannel | undefined;
      if (textCh) {
        const embed = new EmbedBuilder().setColor(0x2b2d31)
          .setAuthor({ name: "now playing" })
          .setDescription(`**[${next.title}](${next.url})**`)
          .addFields(
            { name: "duration",     value: next.duration,           inline: true },
            { name: "requested by", value: `<@${next.requestedId}>`, inline: true },
            { name: "loop",         value: queue.loop,               inline: true },
          )
          .setThumbnail(next.thumbnail)
          .setTimestamp();
        await textCh.send({ embeds: [embed] }).catch(() => null);
      }
      return;
    } catch (err) {
      logger.warn({ err, url: next.url }, "Music stream error — skipping");
      const textCh = guild.channels.cache.get(queue.textChannelId) as TextChannel | undefined;
      if (textCh) await textCh.send({ embeds: [new EmbedBuilder().setColor(0xc0392b).setDescription(`failed to load **${next.title}** — skipping.`)] }).catch(() => null);
      // continue loop → try the next track
    }
  }
}

export function attachPlayerEvents(queue: GuildQueue, guild: { id: string; channels: { cache: Map<string, any> } }): void {
  queue.player.on(AudioPlayerStatus.Idle, () => {
    playNext(queue, guild).catch((err) => logger.warn({ err }, "playNext error"));
  });

  // Do NOT advance here: an errored resource transitions the player to Idle,
  // and the Idle handler above advances. Advancing here too would skip a track.
  queue.player.on("error", (err) => {
    logger.warn({ err }, "AudioPlayer error");
  });

  queue.connection.on(VoiceConnectionStatus.Disconnected, async () => {
    try {
      await entersState(queue.connection, VoiceConnectionStatus.Signalling, 5_000);
      await entersState(queue.connection, VoiceConnectionStatus.Connecting, 5_000);
    } catch {
      deleteQueue(queue.guildId);
    }
  });
}
