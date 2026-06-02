import { Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, GuildMember } from "discord.js";
import { joinVoiceChannel, VoiceConnectionStatus, entersState } from "@discordjs/voice";
import { getQueue, createGuildQueue, deleteQueue } from "../../music/queue.js";
import { playNext, attachPlayerEvents } from "../../music/player.js";
import { logger } from "../../../lib/logger.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let ytdlMod: any = null;
async function getYtdl(): Promise<typeof import("@distube/ytdl-core")> {
  if (!ytdlMod) ytdlMod = await import("@distube/ytdl-core");
  return ytdlMod.default ?? ytdlMod;
}

// youtube-sr: the search API lives on the named `YouTube` export, not on `default`
let ytSearch: { search: (q: string, opts: object) => Promise<any[]>; getPlaylist: (url: string, opts: object) => Promise<any> } | null = null;
async function getYT() {
  if (!ytSearch) {
    const mod = await import("youtube-sr");
    // Named export `YouTube` contains search/getPlaylist
    const yt: any = (mod as any).YouTube ?? (mod as any).default ?? mod;
    ytSearch = yt;
  }
  return ytSearch!;
}

function fmtDuration(sec: number): string {
  if (!sec || sec < 0) return "Live";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${m}:${String(s).padStart(2, "0")}`;
}

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

function getVoiceChannel(message: Message) {
  const member = message.member as GuildMember | null;
  return member?.voice.channel ?? null;
}

// ── ,play ─────────────────────────────────────────────────────────────────

export async function handlePlay(message: Message, args: string[]): Promise<void> {
  if (!message.guildId || !message.guild) return;
  const vc = getVoiceChannel(message);
  if (!vc) { await reply(message, "you need to be in a voice channel."); return; }
  if (!args.length) { await reply(message, "usage: `,play <song name or URL>`"); return; }

  const query = args.join(" ");
  const thinking = await message.reply("searching…").catch(() => null);

  try {
    const lib = await getYtdl();
    const YouTube = await getYT();

    const isUrl = /^https?:\/\//i.test(query);
    const isPlaylistUrl = /[?&]list=/.test(query);

    let tracksToAdd: Array<{ title: string; url: string; duration: string; durationSec: number; thumbnail: string | null }> = [];

    if (isUrl && isPlaylistUrl) {
      const playlist = await YouTube.getPlaylist(query, { fetchAll: true });
      if (!playlist || !playlist.videos?.length) throw new Error("Playlist not found or empty");
      const videos = playlist.videos.slice(0, 25);
      tracksToAdd = videos.map((v: any) => ({
        title: v.title ?? "unknown",
        url: `https://www.youtube.com/watch?v=${v.id}`,
        duration: fmtDuration(Math.floor((v.duration ?? 0) / 1000)),
        durationSec: Math.floor((v.duration ?? 0) / 1000),
        thumbnail: v.thumbnail?.url ?? null,
      }));

      let queue = getQueue(message.guildId);
      if (!queue) {
        const conn = joinVoiceChannel({ channelId: vc.id, guildId: message.guildId, adapterCreator: message.guild.voiceAdapterCreator });
        await entersState(conn, VoiceConnectionStatus.Ready, 10_000);
        queue = createGuildQueue(message.guildId, vc.id, message.channelId, conn);
        attachPlayerEvents(queue, message.guild);
      }
      for (const t of tracksToAdd) queue.tracks.push({ ...t, requestedBy: message.author.username, requestedId: message.author.id });
      if (!queue.current) await playNext(queue, message.guild);
      if (thinking) await thinking.delete().catch(() => null);
      await reply(message, { embeds: [new EmbedBuilder().setColor(0x2b2d31).setDescription(`added **${tracksToAdd.length}** tracks from playlist to the queue.`)] });
      return;
    }

    let videoUrl: string;
    let title: string;
    let durationSec: number;
    let thumbnail: string | null;

    if (isUrl && (lib as any).validateURL(query)) {
      const info = await lib.getInfo(query);
      videoUrl = `https://www.youtube.com/watch?v=${info.videoDetails.videoId}`;
      title = info.videoDetails.title;
      durationSec = parseInt(info.videoDetails.lengthSeconds) || 0;
      thumbnail = info.videoDetails.thumbnails?.[0]?.url ?? null;
    } else {
      const results = await YouTube.search(query, { limit: 1, type: "video" });
      if (!results?.length) throw new Error("No results");
      const v = results[0];
      videoUrl = v.url ?? `https://www.youtube.com/watch?v=${v.id}`;
      title = v.title ?? "unknown";
      durationSec = Math.floor((v.duration ?? 0) / 1000);
      thumbnail = v.thumbnail?.url ?? null;
    }

    const track = {
      title,
      url: videoUrl,
      duration: fmtDuration(durationSec),
      durationSec,
      thumbnail,
      requestedBy: message.author.username,
      requestedId: message.author.id,
    };

    let queue = getQueue(message.guildId);
    if (!queue) {
      const conn = joinVoiceChannel({ channelId: vc.id, guildId: message.guildId, adapterCreator: message.guild.voiceAdapterCreator });
      await entersState(conn, VoiceConnectionStatus.Ready, 10_000);
      queue = createGuildQueue(message.guildId, vc.id, message.channelId, conn);
      attachPlayerEvents(queue, message.guild);
    }

    if (queue.current) {
      queue.tracks.push(track);
      if (thinking) await thinking.delete().catch(() => null);
      const pos = queue.tracks.length;
      const embed = new EmbedBuilder().setColor(0x2b2d31)
        .setAuthor({ name: "added to queue" })
        .setDescription(`**[${track.title}](${track.url})**`)
        .addFields(
          { name: "duration", value: track.duration, inline: true },
          { name: "position", value: `#${pos}`,      inline: true },
        )
        .setThumbnail(track.thumbnail);
      await reply(message, { embeds: [embed] });
    } else {
      queue.tracks.push(track);
      await playNext(queue, message.guild);
      if (thinking) await thinking.delete().catch(() => null);
    }
  } catch (err) {
    logger.warn({ err, query }, "Music play error");
    if (thinking) await thinking.delete().catch(() => null);
    await reply(message, "couldn't find or play that — try a different search or YouTube link.");
  }
}

// ── ,skip ─────────────────────────────────────────────────────────────────

export async function handleSkip(message: Message): Promise<void> {
  if (!message.guildId) return;
  const queue = getQueue(message.guildId);
  if (!queue?.current) { await reply(message, "nothing is playing."); return; }
  const skipped = queue.current.title;
  queue.player.stop();
  await reply(message, { embeds: [new EmbedBuilder().setColor(0x2b2d31).setDescription(`skipped **${skipped}**.`)] });
}

// ── ,stop ─────────────────────────────────────────────────────────────────

export async function handleStop(message: Message): Promise<void> {
  if (!message.guildId) return;
  const queue = getQueue(message.guildId);
  if (!queue) { await reply(message, "not in a voice channel."); return; }
  queue.tracks = [];
  queue.loop = "off";
  deleteQueue(message.guildId);
  await reply(message, { embeds: [new EmbedBuilder().setColor(0x2b2d31).setDescription("stopped and left the voice channel.")] });
}

// ── ,pause / ,resume ──────────────────────────────────────────────────────

export async function handlePause(message: Message): Promise<void> {
  if (!message.guildId) return;
  const queue = getQueue(message.guildId);
  if (!queue?.current) { await reply(message, "nothing is playing."); return; }
  if (queue.player.pause()) {
    await reply(message, { embeds: [new EmbedBuilder().setColor(0x2b2d31).setDescription("paused.")] });
  } else {
    await reply(message, "already paused.");
  }
}

export async function handleResume(message: Message): Promise<void> {
  if (!message.guildId) return;
  const queue = getQueue(message.guildId);
  if (!queue) { await reply(message, "nothing is paused."); return; }
  if (queue.player.unpause()) {
    await reply(message, { embeds: [new EmbedBuilder().setColor(0x2b2d31).setDescription("resumed.")] });
  } else {
    await reply(message, "not paused.");
  }
}

// ── ,queue ────────────────────────────────────────────────────────────────

export async function handleQueue(message: Message): Promise<void> {
  if (!message.guildId) return;
  const queue = getQueue(message.guildId);
  if (!queue?.current && (!queue || queue.tracks.length === 0)) {
    await reply(message, "the queue is empty."); return;
  }

  const lines: string[] = [];
  if (queue.current) lines.push(`**now playing**\n▶ **[${queue.current.title}](${queue.current.url})**  \`${queue.current.duration}\`  — <@${queue.current.requestedId}>`);
  if (queue.tracks.length > 0) {
    lines.push(`\n**up next  (${queue.tracks.length} track${queue.tracks.length !== 1 ? "s" : ""})**`);
    queue.tracks.slice(0, 10).forEach((t, i) => {
      lines.push(`\`${i + 1}\`  [${t.title}](${t.url})  \`${t.duration}\`  — <@${t.requestedId}>`);
    });
    if (queue.tracks.length > 10) lines.push(`…and **${queue.tracks.length - 10}** more`);
  }

  const embed = new EmbedBuilder().setColor(0x2b2d31)
    .setTitle("queue")
    .setDescription(lines.join("\n"))
    .setFooter({ text: `loop: ${queue.loop}  •  volume: ${queue.volume}%` })
    .setTimestamp();
  await reply(message, { embeds: [embed] });
}

// ── ,nowplaying ───────────────────────────────────────────────────────────

export async function handleNowPlaying(message: Message): Promise<void> {
  if (!message.guildId) return;
  const queue = getQueue(message.guildId);
  if (!queue?.current) { await reply(message, "nothing is playing."); return; }
  const t = queue.current;
  const embed = new EmbedBuilder().setColor(0x2b2d31)
    .setAuthor({ name: "now playing" })
    .setDescription(`**[${t.title}](${t.url})**`)
    .addFields(
      { name: "duration",     value: t.duration,            inline: true },
      { name: "requested by", value: `<@${t.requestedId}>`, inline: true },
      { name: "loop",         value: queue.loop,             inline: true },
    )
    .setThumbnail(t.thumbnail);
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId("music_pause").setEmoji("⏸").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("music_skip").setEmoji("⏭").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("music_stop").setEmoji("⏹").setStyle(ButtonStyle.Danger),
  );
  await reply(message, { embeds: [embed], components: [row] });
}

// ── ,volume ───────────────────────────────────────────────────────────────

export async function handleVolume(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const queue = getQueue(message.guildId);
  if (!queue) { await reply(message, "not playing anything."); return; }
  const vol = parseInt(args[0]);
  if (isNaN(vol) || vol < 1 || vol > 150) { await reply(message, "volume must be between **1** and **150**."); return; }
  queue.volume = vol;
  const state = queue.player.state;
  if (state.status !== "idle" && (state as any).resource?.volume) {
    (state as any).resource.volume.setVolume(vol / 100);
  }
  await reply(message, { embeds: [new EmbedBuilder().setColor(0x2b2d31).setDescription(`volume set to **${vol}%**.`)] });
}

// ── ,loop ─────────────────────────────────────────────────────────────────

export async function handleLoop(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const queue = getQueue(message.guildId);
  if (!queue) { await reply(message, "not playing anything."); return; }
  const modes = ["off", "track", "queue"] as const;
  const mode = (args[0]?.toLowerCase() as (typeof modes)[number]) ?? null;
  if (mode && modes.includes(mode)) {
    queue.loop = mode;
  } else {
    const idx = modes.indexOf(queue.loop);
    queue.loop = modes[(idx + 1) % modes.length];
  }
  await reply(message, { embeds: [new EmbedBuilder().setColor(0x2b2d31).setDescription(`loop set to **${queue.loop}**.`)] });
}

// ── ,shuffle ──────────────────────────────────────────────────────────────

export async function handleShuffle(message: Message): Promise<void> {
  if (!message.guildId) return;
  const queue = getQueue(message.guildId);
  if (!queue || queue.tracks.length < 2) { await reply(message, "not enough tracks to shuffle."); return; }
  for (let i = queue.tracks.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [queue.tracks[i], queue.tracks[j]] = [queue.tracks[j], queue.tracks[i]];
  }
  await reply(message, { embeds: [new EmbedBuilder().setColor(0x2b2d31).setDescription(`shuffled **${queue.tracks.length}** tracks.`)] });
}

// ── ,leave ────────────────────────────────────────────────────────────────

export async function handleLeave(message: Message): Promise<void> {
  if (!message.guildId) return;
  const queue = getQueue(message.guildId);
  if (!queue) { await reply(message, "not in a voice channel."); return; }
  deleteQueue(message.guildId);
  await reply(message, { embeds: [new EmbedBuilder().setColor(0x2b2d31).setDescription("left the voice channel.")] });
}
