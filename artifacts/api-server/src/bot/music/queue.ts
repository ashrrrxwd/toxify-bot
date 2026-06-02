import {
  AudioPlayer, VoiceConnection,
  createAudioPlayer, NoSubscriberBehavior,
} from "@discordjs/voice";
import type { ChildProcess } from "node:child_process";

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
  currentProc: ChildProcess | null;
  isAdvancing: boolean;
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
    try { q.currentProc?.kill("SIGKILL"); } catch { /* ignore */ }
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
    tracks: [], current: null, currentProc: null, isAdvancing: false,
    loop: "off", volume: 100,
  };
  queues.set(guildId, queue);
  connection.subscribe(player);
  return queue;
}
