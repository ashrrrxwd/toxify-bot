import {
  AudioPlayer, VoiceConnection,
  createAudioPlayer, NoSubscriberBehavior,
} from "@discordjs/voice";

export interface Track {
  title: string;
  url: string;
  duration: string;
  durationSec: number;
  thumbnail: string | null;
  requestedBy: string;
  requestedId: string;
}

export interface GuildQueue {
  guildId: string;
  voiceChannelId: string;
  textChannelId: string;
  connection: VoiceConnection;
  player: AudioPlayer;
  tracks: Track[];
  current: Track | null;
  loop: "off" | "track" | "queue";
  volume: number;
}

const queues = new Map<string, GuildQueue>();

export function getQueue(guildId: string): GuildQueue | undefined {
  return queues.get(guildId);
}

export function deleteQueue(guildId: string): void {
  const q = queues.get(guildId);
  if (q) {
    try { q.player.stop(true); } catch { /* ignore */ }
    try { q.connection.destroy(); } catch { /* ignore */ }
    queues.delete(guildId);
  }
}

export function createGuildQueue(
  guildId: string,
  voiceChannelId: string,
  textChannelId: string,
  connection: VoiceConnection,
): GuildQueue {
  const player = createAudioPlayer({
    behaviors: { noSubscriber: NoSubscriberBehavior.Pause },
  });
  const queue: GuildQueue = {
    guildId, voiceChannelId, textChannelId,
    connection, player,
    tracks: [], current: null,
    loop: "off", volume: 100,
  };
  queues.set(guildId, queue);
  connection.subscribe(player);
  return queue;
}
