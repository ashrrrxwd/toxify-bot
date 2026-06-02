# Greed-style Discord Bot

A feature-rich Discord bot similar to Greed/greed.best with moderation, economy, utility, and fun commands.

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
- `artifacts/api-server/src/bot/commands/moderation/` — ban, kick, mute, unmute, warn, warnings, purge, unban, slowmode, lock
- `artifacts/api-server/src/bot/commands/economy/` — balance, daily, work, deposit, withdraw, rob, leaderboard, give
- `artifacts/api-server/src/bot/commands/utility/` — userinfo, serverinfo, avatar, embed, setup, role, ping, giveaway
- `artifacts/api-server/src/bot/commands/fun/` — coinflip, slots, 8ball, rps
- `artifacts/api-server/src/bot/store.ts` — in-memory store for guild settings, economy, warnings, giveaways, snipes, voicemaster channels
- `artifacts/api-server/src/bot/events/` — ready, interactionCreate, guildMemberAdd, guildMemberRemove, presenceUpdate, voiceStateUpdate, messageCreate, messageDelete

## Architecture decisions

- In-memory store (no DB) for speed; restart clears all data — add Postgres persistence if needed long-term
- Slash commands deployed globally on every bot start (may take up to 1 hour to propagate to all guilds)
- Bot and Express API server share the same process
- Cooldowns managed per-command in memory using Collection maps
- Default prefix is `,` (Bleed-style) — configurable per guild via `/setup prefix`

## Product

**30 slash commands across 4 categories + text commands:**

### Moderation
`/ban`, `/kick`, `/mute`, `/unmute`, `/warn`, `/warnings`, `/purge`, `/unban`, `/slowmode`, `/lock`

### Economy
`/balance`, `/daily`, `/work`, `/deposit`, `/withdraw`, `/rob`, `/leaderboard`, `/give`

### Utility
`/userinfo`, `/serverinfo`, `/avatar`, `/embed`, `/setup`, `/role`, `/ping`, `/giveaway`

#### Setup subcommands
- `/setup welcome` — welcome message channel & text
- `/setup goodbye` — goodbye message channel & text
- `/setup autorole` — auto-assign role on join
- `/setup modlog` — mod log channel
- `/setup vanity <url> <role>` — vanity role for users with invite in status
- `/setup voicemaster <channel>` — join-to-create voice channel
- `/setup prefix <prefix>` — set text command prefix
- `/setup view` — view all settings

#### Giveaway subcommands
- `/giveaway start <duration> <prize>` — start a giveaway (e.g. `1h`, `30m`)
- `/giveaway end <messageId>` — end early
- `/giveaway reroll <messageId>` — reroll winners
- `/giveaway list` — list active giveaways

### Fun
`/coinflip`, `/slots`, `/8ball`, `/rps`

### Text Commands (prefix: `,` by default)
| Command | Aliases | Description |
|---|---|---|
| `,ban @user [reason]` | `,b` | Ban a user |
| `,kick @user [reason]` | `,k` | Kick a user |
| `,mute @user <duration> [reason]` | `,m` | Mute a user |
| `,warn @user <reason>` | `,w` | Warn a user |
| `,purge <amount>` | `,clear`, `,prune` | Bulk delete messages |
| `,unban <id>` | — | Unban by ID |
| `,s` | `,snipe` | Show last deleted message |
| `,av [@user]` | `,avatar` | Show avatar |
| `,whois [@user]` | `,userinfo`, `,ui` | User info |
| `,ping` | — | Bot latency |
| `,help` | `,h` | List text commands |

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Slash commands are deployed globally — can take up to 1 hour to show in new servers
- The bot needs **Server Members Intent**, **Message Content Intent**, and **Presence Intent** enabled in the Discord Developer Portal → Bot settings
- Economy data and giveaways reset on server restart (in-memory only)
- Vanity role requires the **Presence Intent** to be enabled in the Discord Developer Portal
- VoiceMaster requires the bot to have **Manage Channels** and **Move Members** permissions
- `/setup` requires Manage Server permission; moderation commands require relevant mod permissions
