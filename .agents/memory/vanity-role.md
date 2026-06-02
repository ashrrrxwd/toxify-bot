---
name: Vanity role matching
description: How the vanity-in-status role feature stores and matches the invite code
---

The `presenceUpdate` handler checks a user's status/activity text for the guild's
vanity invite. It lowercases the status text and expects the stored `vanityUrl`
to be a **bare, lowercased code** (no `discord.gg/` prefix) — it builds
`discord.gg/${vanityUrl}` itself when matching.

**Rule:** Every place that writes `vanityUrl` (prefix `,setup vanity` and the
slash `/setup vanity`) must clean and lowercase the input identically:
strip `https://`, `discord.gg/`, `discord(app).com/invite/`, any slashes, then
`.toLowerCase()`.

**Why:** The prefix path originally stored the raw arg, so a code with any
uppercase or a pasted `discord.gg/...` URL silently never matched (case mismatch
or a doubled `discord.gg/discord.gg/...`). The slash path cleaned it, the prefix
path did not — they diverged.

**How to apply:** If you add another way to configure the vanity, reuse the same
cleaning. Also note: the role is only granted/removed on the next presence
*change*; setting it up does not retroactively scan members already displaying it.
