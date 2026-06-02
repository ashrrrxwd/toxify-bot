# Running the toxify Discord bot locally

This is a pnpm monorepo. The bot + API server live in `artifacts/api-server`.

## Prerequisites

- **Node.js 24+** — https://nodejs.org
- **pnpm 9+** — `npm install -g pnpm`
- **PostgreSQL** database (local or hosted). The bot stores all its state
  (economy, XP, message/voice stats, settings, tickets, booster roles, etc.)
  in Postgres so it survives restarts.
- A **Discord bot application** — https://discord.com/developers/applications
  - Copy the **Bot Token** and the **Application (Client) ID**.
  - Under **Bot → Privileged Gateway Intents**, enable:
    **Message Content Intent**, **Server Members Intent**, and **Presence Intent**.

## 1. Install dependencies

From the project root:

```bash
pnpm install
```

## 2. Configure environment variables

Copy the example file and fill in your values:

```bash
cp .env.example .env
```

Then edit `.env`:

```
DISCORD_TOKEN=your-bot-token
DISCORD_CLIENT_ID=your-application-id
DATABASE_URL=postgres://user:password@localhost:5432/toxify
PORT=8080
```

> The app reads real environment variables, not the `.env` file directly.
> Either export them in your shell, or use a loader. The commands below show
> both options.

## 3. Create the database tables

This pushes the schema (the `bot_state` table) to your database:

```bash
# load env then push schema
set -a; . ./.env; set +a
pnpm --filter @workspace/db run push
```

## 4. Run the bot

```bash
set -a; . ./.env; set +a
pnpm --filter @workspace/api-server run dev
```

You should see `Logged in as /toxify#...` in the console. Invite the bot to a
server (OAuth2 URL with the `bot` + `applications.commands` scopes) and use the
`,help` command (default prefix is `,`).

## Notes

- Default command prefix is `,` — change it per-server with `,setup prefix <char>`.
- Only two slash commands exist (`/commands`, `/cmds`); everything else is prefix-based.
- Music features need network access to YouTube; voice features use native
  modules (`@discordjs/voice`, `@napi-rs/canvas`) that install automatically
  with `pnpm install`.
- `PORT` can be any free port; it's the local Express API port.
