---
name: Music deps on Replit
description: How to make @discordjs/voice + ytdl-core work in the esbuild ESM bundle on Replit
---

## The rule
Use `@distube/ytdl-core` + `youtube-sr` for audio streaming and search (both pure JS). Do NOT use `play-dl` — it pulls in `@snazzah/davey` (a native addon that pnpm skips as an optional peer, causing runtime `ERR_MODULE_NOT_FOUND`).

## youtube-sr import gotcha
`youtube-sr`'s search/getPlaylist API lives on the **named export `YouTube`**, not on `default`. The module namespace has keys: `Channel, Formatter, Playlist, YouTube, Video, default, module.exports`. Always extract it as: `const yt = mod.YouTube ?? mod.default ?? mod`. Using `mod.default ?? mod` returns the namespace object (not `YouTube`), and calling `.search()` on it throws "not a function".

## ytdl-core decipher warnings
`@distube/ytdl-core` prints "Could not parse decipher function / Stream URLs will be missing" on every `getInfo` call as of v4.16.12 (latest). Despite the warning, audio-only stream URLs **are** still present and playback works. The warnings are noise from a stale internal parser — ignore them.

## Why
- `@discordjs/opus` native build fails on Replit's NixOS sandbox.
- `play-dl` requires `@snazzah/davey` (native WASM/native addon) which pnpm does NOT install by default when it's an optional peer → runtime crash.
- `prism-media` and `@snazzah/davey` are transitive deps of `@discordjs/voice` that pnpm does NOT hoist into `artifacts/api-server/node_modules/`. They must be added as **direct** deps (`pnpm --filter @workspace/api-server add prism-media @snazzah/davey`) so they're symlinked locally and resolvable from `dist/`.

## How to apply
- Opus encoder: `opusscript` (pure JS). Already installed. `@discordjs/voice` auto-detects it.
- Audio streaming: `@distube/ytdl-core` (call as `lib(url, { filter:'audioonly', quality:'highestaudio' })`).
- Search: `youtube-sr` (use `YouTube.search(query, { limit:1, type:'video' })`).
- System ffmpeg (`/nix/store/.../ffmpeg`) is available — no need for `ffmpeg-static`.
- `build.mjs` externals must include: `ffmpeg-static`, `play-opus`, `play-audio`, `@snazzah/davey`, `@snazzah/davey-linux-x64-gnu`, `opusscript`, `@discordjs/opus`, `prism-media`, `@distube/ytdl-core`, `youtube-sr`.
- Direct deps in `package.json`: `@discordjs/voice`, `opusscript`, `prism-media`, `@snazzah/davey`, `@distube/ytdl-core`, `youtube-sr`.
- Dynamic import pattern for CJS/ESM interop: `const mod = await import('pkg'); return mod.default ?? mod;`
