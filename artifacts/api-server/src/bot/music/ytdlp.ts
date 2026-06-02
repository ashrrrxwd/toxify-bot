import { spawn, type ChildProcess } from "node:child_process";
import type { Readable } from "node:stream";

// Optional path to a Netscape-format cookies.txt. Set YT_DLP_COOKIES if YouTube
// starts requiring "Sign in to confirm you're not a bot" on your host's IP.
const COOKIES = process.env["YT_DLP_COOKIES"];

const YTDLP_BIN = process.env["YT_DLP_PATH"] ?? "yt-dlp";

function cookieArgs(): string[] {
  return COOKIES ? ["--cookies", COOKIES] : [];
}

export interface TrackMeta {
  title: string;
  url: string;
  durationSec: number;
  thumbnail: string | null;
}

/**
 * Spawn yt-dlp to stream the best audio of `url` to stdout.
 * The returned stream is piped into a discord.js AudioResource (Arbitrary input,
 * transcoded by ffmpeg). Caller is responsible for killing `proc` when done.
 */
export function getAudioStream(url: string): { stream: Readable; proc: ChildProcess } {
  const args = [
    url,
    "-f", "bestaudio[ext=webm]/bestaudio/best",
    "-o", "-",
    "--no-playlist",
    "--quiet",
    "--no-warnings",
    "--no-progress",
    ...cookieArgs(),
  ];
  const proc = spawn(YTDLP_BIN, args, { stdio: ["ignore", "pipe", "pipe"] });
  // Drain stderr so the process never blocks on a full pipe buffer.
  proc.stderr?.resume();
  return { stream: proc.stdout as Readable, proc };
}

/** Fetch metadata for a single URL via yt-dlp --dump-single-json. */
export function getMetadata(url: string): Promise<TrackMeta> {
  return new Promise((resolve, reject) => {
    const args = [
      url,
      "--dump-single-json",
      "--no-playlist",
      "--quiet",
      "--no-warnings",
      ...cookieArgs(),
    ];
    const proc = spawn(YTDLP_BIN, args, { stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    let err = "";
    proc.stdout.on("data", (d) => (out += d.toString()));
    proc.stderr.on("data", (d) => (err += d.toString()));
    proc.on("error", reject);
    proc.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(err.trim() || `yt-dlp exited with code ${code}`));
        return;
      }
      try {
        const j = JSON.parse(out);
        resolve({
          title: j.title ?? "unknown",
          url: j.webpage_url ?? url,
          durationSec: Math.floor(j.duration ?? 0),
          thumbnail: j.thumbnail ?? null,
        });
      } catch (e) {
        reject(e as Error);
      }
    });
  });
}
