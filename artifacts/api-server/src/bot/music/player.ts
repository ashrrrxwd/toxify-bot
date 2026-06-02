import {
  AudioPlayerStatus, createAudioResource, StreamType, VoiceConnectionStatus, entersState,
} from "@discordjs/voice";
import { EmbedBuilder, TextChannel } from "discord.js";
import { GuildQueue, deleteQueue } from "./queue.js";
import { logger } from "../../lib/logger.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let ytdlMod: any = null;
async function getYtdl(): Promise<typeof import("@distube/ytdl-core")> {
  if (!ytdlMod) ytdlMod = await import("@distube/ytdl-core");
  return ytdlMod.default ?? ytdlMod;
}

export async function playNext(queue: GuildQueue, guild: { id: string; channels: { cache: Map<string, any> } }): Promise<void> {
  if (queue.loop === "track" && queue.current) {
    queue.tracks.unshift(queue.current);
  } else if (queue.loop === "queue" && queue.current) {
    queue.tracks.push(queue.current);
  }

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
    const lib = await getYtdl();
    const stream = (lib as any)(next.url, {
      filter: "audioonly",
      quality: "highestaudio",
      highWaterMark: 1 << 25,
    });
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
  } catch (err) {
    logger.warn({ err, url: next.url }, "Music stream error — skipping");
    const textCh = guild.channels.cache.get(queue.textChannelId) as TextChannel | undefined;
    if (textCh) await textCh.send({ embeds: [new EmbedBuilder().setColor(0xc0392b).setDescription(`failed to load **${next.title}** — skipping.`)] }).catch(() => null);
    await playNext(queue, guild);
  }
}

export function attachPlayerEvents(queue: GuildQueue, guild: { id: string; channels: { cache: Map<string, any> } }): void {
  queue.player.on(AudioPlayerStatus.Idle, () => {
    playNext(queue, guild).catch((err) => logger.warn({ err }, "playNext error"));
  });

  queue.player.on("error", (err) => {
    logger.warn({ err }, "AudioPlayer error");
    playNext(queue, guild).catch((e) => logger.warn({ e }, "playNext after error"));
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
