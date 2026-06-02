# Greed-style Discord Bot

A feature-rich Discord bot similar to Greed/greed.best with moderation, economy, utility, and fun commands.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — build and start the bot + API server
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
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
- `artifacts/api-server/src/bot/commands/utility/` — userinfo, serverinfo, avatar, embed, setup, role, ping
- `artifacts/api-server/src/bot/commands/fun/` — coinflip, slots, 8ball, rps
- `artifacts/api-server/src/bot/store.ts` — in-memory store for guild settings, economy, warnings
- `artifacts/api-server/src/bot/events/` — ready, interactionCreate, guildMemberAdd, guildMemberRemove

## Architecture decisions

- In-memory store (no DB) for speed; restart clears all data — add Postgres persistence if needed long-term
- Slash commands deployed globally on every bot start (may take up to 1 hour to propagate to all guilds)
- Bot and Express API server share the same process
- Cooldowns managed per-command in memory using Collection maps

## Product

**29 slash commands across 4 categories:**

### Moderation
`/ban`, `/kick`, `/mute`, `/unmute`, `/warn`, `/warnings`, `/purge`, `/unban`, `/slowmode`, `/lock`

### Economy
`/balance`, `/daily`, `/work`, `/deposit`, `/withdraw`, `/rob`, `/leaderboard`, `/give`

### Utility
`/userinfo`, `/serverinfo`, `/avatar`, `/embed`, `/setup`, `/role`, `/ping`

### Fun
`/coinflip`, `/slots`, `/8ball`, `/rps`

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Slash commands are deployed globally — can take up to 1 hour to show in new servers
- The bot needs **Server Members Intent** and **Message Content Intent** enabled in the Discord Developer Portal → Bot settings
- Economy data resets on server restart (in-memory only)
- `/setup` requires Manage Server permission; moderation commands require relevant mod permissions

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
