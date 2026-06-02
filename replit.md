# Greed/Bleed-style Discord Bot

A feature-rich Discord bot similar to Greed/greed.best with moderation, economy, utility, fun, leveling, and stats.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — build and start the bot + API server
- `pnpm run typecheck` — full typecheck across all packages
- Required env secrets: `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- Discord: discord.js v14
- Build: esbuild (ESM bundle)

## Where things live

- `artifacts/api-server/src/bot/` — all bot code
- `artifacts/api-server/src/bot/commands/prefix/` — all command logic (mod, eco, fun, util, giveaway, level, stats)
- `artifacts/api-server/src/bot/commands/slash/commands.ts` — **only** slash command (/commands, /cmds)
- `artifacts/api-server/src/bot/store.ts` — in-memory store (guild settings, economy, warnings, giveaways, snipes, XP, message logs, voice sessions)
- `artifacts/api-server/src/bot/client.ts` — BotClient singleton (setClient/getClient)
- `artifacts/api-server/src/bot/events/` — ready, interactionCreate (slash /commands only), guildMemberAdd, guildMemberRemove, presenceUpdate, voiceStateUpdate, messageCreate, messageDelete

## Architecture decisions

- **Only 2 slash commands exist: `/commands` and `/cmds`** — they show the full command list
- **All bot functionality is prefix-based** — default prefix is `,` (Bleed-style), configurable per guild via `,setup prefix`
- In-memory store (no DB) for speed; restart clears all data — add Postgres persistence if needed long-term
- Bot and Express API server share the same process
- XP/leveling: 15–25 XP per message, 60s cooldown, Mee6-style formula (`5n² + 50n + 100`)
- Stats tracking: every message is logged (last 14d) with timestamp + channelId; voice sessions tracked with join/leave times

## Product — All Commands (prefix `,`)

### Moderation
| Command | Aliases | Description |
|---|---|---|
| `,ban @user [reason]` | `,b` | Ban |
| `,kick @user [reason]` | `,k` | Kick |
| `,mute @user <dur> [reason]` | `,timeout` | Timeout (e.g. `10m`, `1h`) |
| `,unmute @user` | `,untimeout` | Remove timeout |
| `,warn @user <reason>` | `,w` | Warn |
| `,warnings @user` | `,warns` | List warnings; sub: `remove`, `clear` |
| `,purge <1-100>` | `,clear`, `,prune` | Bulk delete |
| `,unban <id>` | — | Unban by ID |
| `,slowmode <seconds>` | `,sm` | Set slowmode |
| `,lock` | — | Lock channel |
| `,unlock` | — | Unlock channel |

### Economy
| Command | Aliases | Description |
|---|---|---|
| `,balance [@user]` | `,bal`, `,wallet` | Check balance |
| `,daily` | — | Claim 500 coins (24h) |
| `,work` | — | Work for 60–250 coins (1h) |
| `,deposit <amt\|all>` | `,dep` | Deposit to bank |
| `,withdraw <amt\|all>` | `,with` | Withdraw from bank |
| `,rob @user` | — | Rob (30m cd, 45% success) |
| `,leaderboard` | `,lb`, `,top` | Economy leaderboard |
| `,give @user <amt>` | `,pay` | Give coins |

### Fun
| Command | Aliases | Description |
|---|---|---|
| `,coinflip <h\|t> [bet]` | `,cf`, `,flip` | Coinflip with optional bet |
| `,slots <bet>` | `,slot` | Slot machine |
| `,8ball <question>` | `,eightball` | Magic 8-ball |
| `,rps <r\|p\|s>` | `,rockpaperscissors` | Rock paper scissors |

### Giveaway
| Command | Aliases | Description |
|---|---|---|
| `,gstart <dur> <winners> <prize>` | — | Start giveaway |
| `,gend <messageID>` | `,giveaway end` | End early |
| `,greroll <messageID>` | `,giveaway reroll` | Reroll |
| `,glist` | `,giveaway list` | List active |

### Leveling / XP
| Command | Aliases | Description |
|---|---|---|
| `,rank [@user]` | `,level`, `,xp` | Show level, XP, progress bar |
| `,xplb` | `,ranklist`, `,toplevel` | XP leaderboard |

### Stats (Statbot-style)
| Command | Aliases | Description |
|---|---|---|
| `,stats [@user]` | `,su` | User stats: messages 1d/7d/14d, voice time, rank, XP, top channels |
| `,sstats` | `,serverstats` | Server overview stats |

### Utility
| Command | Aliases | Description |
|---|---|---|
| `,userinfo [@user]` | `,ui`, `,whois` | User info |
| `,serverinfo` | `,si`, `,guild` | Server info |
| `,avatar [@user]` | `,av`, `,pfp` | Avatar (PNG/JPG/WEBP links) |
| `,ping` | — | Bot latency |
| `,snipe` | `,s` | Last deleted message |
| `,role add\|remove @user @role` | — | Add/remove role |
| `,embed <text>` | — | Post embed (title \| desc) |
| `,help` | `,h`, `,cmds`, `,commands` | Full command list |

### Setup (`,setup <subcommand>`)
Channel/category options accept a **#mention**, a raw **ID**, or just the channel/category **name** typed as text (case-insensitive; dashes/underscores/spaces are normalized). Resolution helper: `src/bot/utils/resolve-channel.ts`.

| Subcommand | Description |
|---|---|
| `welcome <ch> [msg]` | Welcome channel + message |
| `goodbye <ch> [msg]` | Goodbye channel + message |
| `autorole @role` | Auto-assign role on join |
| `modlog <ch>` | Mod log channel |
| `vanity <code> @role` | Vanity role for users with invite in status |
| `voicemaster <voice ch>` | Join-to-create voice channel |
| `prefix <char>` | Change bot prefix |
| `levelup <ch>` | Level-up announcement channel |
| `view` | Show current config |

`,ticket setup <category> [#log]` also accepts the category by **name**/ID/mention. (Log channel: mention/ID, or name when the category was given as a mention.)

### Booster Role (`,br`) — server boosters only
Lets a **server booster** create a personal, purely-cosmetic role (created with **no permissions**). Gated by `member.premiumSince` (Manage Server admins also allowed). Bot needs **Manage Roles** and its top role above the booster role. Stored per-user in `boosterRoles` Map (`src/bot/store.ts`), persisted via the bot_state snapshot.

| Command | Description |
|---|---|
| `,br [name]` (alias `,boosterrole`) | Create your role (defaults to your username) or show its info if it exists |
| `,br name <text>` | Rename your role |
| `,br color #RRGGBB` | Set role color — **requires server Boost Level 1+** |
| `,br icon <emoji>` / attach image | Set role icon — **requires Boost Level 2+ or `ROLE_ICONS` feature**; accepts a unicode emoji, custom emoji, or an attached image (<256KB) |
| `,br delete` | Delete your booster role |

Boost gating reads `guild.premiumTier`. Note: there is **no auto-revocation** when a member stops boosting — the cosmetic role persists until manually deleted (deliberate, matches common bot behavior).

### Hunt & Animals (OwO-style)
| Command | Aliases | Description |
|---|---|---|
| `,hunt` | `,h!` | Hunt for animals (30s cooldown) — 20 animals across 5 rarities |
| `,zoo [@user]` | — | View your animal collection grouped by rarity |
| `,sell animals` | — | Sell all animals for coins |
| `,sell <name>` | — | Sell one animal type |

### Battle
| Command | Aliases | Description |
|---|---|---|
| `,battle @user [bet]` | `,fight` | Challenge a user to a battle (optional coin bet) |
| `,accept` | `,a` | Accept a pending battle challenge |
| `,deny` | `,decline` | Decline a battle challenge |

### Cases & Crates
| Command | Description |
|---|---|
| `,cases [@user]` | View your cases (also `,crates`) |
| `,open <type>` | Open a case — types: `common`, `rare`, `epic`, `legendary` |

Case drop schedule on level-up: every 5 levels → common; every 10 → +rare; every 25 → +epic; every 50 → +legendary. Cases also sold in `,shop`.

### Music
| Command | Aliases | Description |
|---|---|---|
| `,play <query\|URL>` | `,p` | Search YouTube or paste a link |
| `,skip` | `,sk`, `,next` | Skip current track |
| `,stop` | — | Stop playback and leave |
| `,pause` | — | Pause playback |
| `,resume` | `,unpause` | Resume playback |
| `,queue` | `,q` | Show the queue |
| `,nowplaying` | `,np` | Now-playing card with ⏸/⏭/⏹ buttons |
| `,volume <1-150>` | `,vol` | Adjust volume |
| `,loop [off\|track\|queue]` | — | Cycle or set loop mode |
| `,shuffle` | — | Shuffle the queue |
| `,leave` | `,dc`, `,disconnect` | Leave voice channel |

### Slash commands (only 2 remain)
- `/commands` — shows full command list (ephemeral)
- `/cmds` — same as above

## Gotchas

- **Message Content Intent**, **Server Members Intent**, and **Presence Intent** must be enabled in Discord Developer Portal → Bot settings
- Slash commands are global — can take up to 1 hour to propagate to new servers
- All state (economy, XP, message/voice stats, settings, tickets, etc.) **persists across restarts** via a Postgres `bot_state` snapshot (`src/bot/persistence.ts`): saved every 15s, flushed on SIGTERM/SIGINT, restored on startup. In-progress voice sessions (`activeVoice`) are persisted and reconciled against live voice presence on `ready`, so voice time keeps accruing across restarts
- Vanity role requires **Presence Intent** enabled in Discord Dev Portal
- VoiceMaster requires **Manage Channels** and **Move Members** bot permissions
- **Music streaming uses the system `yt-dlp` binary + ffmpeg** (not ytdl-core, which gets YouTube's "Sign in to confirm you're not a bot" block on datacenter IPs). Replit: `installSystemDependencies(["yt-dlp"])`; Railway: installed via `nixpacks.toml`. Optional `YT_DLP_COOKIES` (cookies.txt path) and `YT_DLP_PATH` env overrides. Search still uses youtube-sr
- Stats track messages for last 14 days only; voice sessions also 14d window
- XP cooldown is 60s per user per guild to prevent spam farming

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._
