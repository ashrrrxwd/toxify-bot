import {
  EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
} from "discord.js";

export const CATEGORIES = [
  { value: "moderation", label: "Moderation",      description: "ban, kick, mute, warn, purge…"        },
  { value: "economy",    label: "Economy",          description: "balance, daily, work, rob, shop…"     },
  { value: "games",      label: "Games",            description: "blackjack, tictactoe, slots, rps…"    },
  { value: "fun",        label: "Fun",              description: "8ball, urban, pp, iq, mock, uwu…"     },
  { value: "leveling",   label: "Leveling & Stats", description: "rank, xp leaderboard, stats card…"   },
  { value: "giveaway",   label: "Giveaway",         description: "start, end, reroll, list…"           },
  { value: "utility",    label: "Utility",          description: "userinfo, snipe, remind, calc, steal…"},
  { value: "hunting",    label: "Hunt & Battle",    description: "hunt animals, zoo, sell, battle…"    },
  { value: "server",     label: "Server Features",  description: "tickets, reactroles, starboard, automod, logs…" },
  { value: "setup",      label: "Setup & Custom",   description: "welcome, autorole, prefix, voicemaster…" },
  { value: "music",      label: "Music",            description: "play, skip, queue, loop, volume…"    },
] as const;

export type Category = (typeof CATEGORIES)[number]["value"];

export function helpSelectMenu(active?: Category): ActionRowBuilder<StringSelectMenuBuilder> {
  const menu = new StringSelectMenuBuilder()
    .setCustomId("help_cat")
    .setPlaceholder("choose a category…")
    .addOptions(
      CATEGORIES.map((c) =>
        new StringSelectMenuOptionBuilder()
          .setValue(c.value)
          .setLabel(c.label)
          .setDescription(c.description)
          .setDefault(c.value === active)
      )
    );
  return new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(menu);
}

export function buildLandingEmbed(botName: string, prefix: string, avatarURL: string | undefined): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0x2b2d31)
    .setAuthor({ name: `${botName}  •  prefix: ${prefix}`, iconURL: avatarURL })
    .setDescription(
      CATEGORIES.map((c) => `**${c.label}** — ${c.description}`).join("\n")
    )
    .setFooter({ text: "select a category below to view commands" })
    .setTimestamp();
}

export function buildCategoryEmbed(category: Category, prefix: string, botName: string, avatarURL: string | undefined): EmbedBuilder {
  const p = prefix;
  const c = CATEGORIES.find((x) => x.value === category)!;

  const fields: Record<Category, { name: string; lines: string[] }> = {
    moderation: {
      name: "Moderation",
      lines: [
        `\`${p}ban @user [reason]\`  •  \`${p}kick @user [reason]\`  •  \`${p}unban <id>\``,
        `\`${p}softban @user\`  •  \`${p}tempban @user <dur>\`  •  \`${p}banlist\``,
        `\`${p}mute @user <dur>\`  •  \`${p}unmute @user\``,
        `\`${p}warn @user <reason>\`  •  \`${p}warnings [@user]\``,
        `\`${p}purge <1-100>\`  •  \`${p}slowmode <secs>\``,
        `\`${p}lock\`  •  \`${p}unlock\`  •  \`${p}lockdown [reason]\`  •  \`${p}unlockdown [reason]\``,
        `\`${p}hide [#ch]\`  •  \`${p}unhide [#ch]\``,
        `\`${p}nuke\` — clone channel to wipe history`,
        `\`${p}imute @user\`  •  \`${p}iunmute @user\` — block/unblock images in this channel`,
        `\`${p}vcmute @user\`  •  \`${p}vcunmute @user\`  •  \`${p}vcdeafen @user\`  •  \`${p}vcundeafen @user\``,
        `\`${p}vckick @user\` — disconnect from VC  •  \`${p}strip @user\` — remove all roles`,
        `\`${p}roleall @role\`  •  \`${p}unroleall @role\` — mass-add/remove a role`,
        `\`${p}nick @user [name]\`  •  \`${p}dehoist\``,
      ],
    },
    economy: {
      name: "Economy",
      lines: [
        `\`${p}balance [@user]\`  •  \`${p}daily\`  •  \`${p}work\``,
        `\`${p}deposit <amt|all>\`  •  \`${p}withdraw <amt|all>\``,
        `\`${p}rob @user\`  •  \`${p}give @user <amt>\``,
        `\`${p}leaderboard\`  •  \`${p}shop\`  •  \`${p}buy <item>\`  •  \`${p}inventory\``,
        `\`${p}cases\` — view your cases  •  \`${p}open <type>\` — open a case`,
        `Cases drop every 5 levels (milestone levels give rarer ones) and can be bought in \`${p}shop\`.`,
      ],
    },
    hunting: {
      name: "Hunt & Battle",
      lines: [
        `\`${p}hunt\` — hunt for animals (30s cooldown)  •  20 different animals across 5 rarities`,
        `\`${p}zoo [@user]\` — view your animal collection`,
        `\`${p}sell animals\` — sell all animals for coins  •  \`${p}sell <name>\` — sell one type`,
        `\`${p}battle @user [bet]\` — challenge someone to a PvP battle (optional coin bet)`,
        `\`${p}accept\` — accept a pending battle  •  \`${p}deny\` — decline`,
        `Battle outcome is level-weighted (higher level = slight edge). Winner takes the bet!`,
      ],
    },
    games: {
      name: "Games",
      lines: [
        `\`${p}blackjack <bet>\` — hit or stand against the dealer`,
        `\`${p}tictactoe @user\` — classic 3×3 board with buttons`,
        `\`${p}coinflip <h|t> [bet]\` — flip a coin`,
        `\`${p}slots <bet>\` — spin the slot machine`,
        `\`${p}rps <r|p|s>\` — rock paper scissors`,
      ],
    },
    fun: {
      name: "Fun",
      lines: [
        `\`${p}8ball <question>\`  •  \`${p}joke\`  •  \`${p}fact\``,
        `\`${p}wyr\`  •  \`${p}truth\`  •  \`${p}dare\``,
        `\`${p}pp [@user]\`  •  \`${p}iq [@user]\`  •  \`${p}gay [@user]\`  •  \`${p}ip [@user]\` — fake "ip grabber" troll`,
        `\`${p}ship @user1 @user2\`  •  \`${p}rate <thing>\``,
        `\`${p}mock <text>\`  •  \`${p}reverse <text>\`  •  \`${p}uwu <text>\`  •  \`${p}clap <text>\``,
        `\`${p}urban <term>\` — Urban Dictionary definition`,
      ],
    },
    leveling: {
      name: "Leveling & Stats",
      lines: [
        `\`${p}rank [@user]\` — level card with XP progress bar`,
        `\`${p}xplb\` — server XP leaderboard`,
        `\`${p}stats [@user]\` — Statbot-style activity card with navigation`,
        `\`${p}sstats\` — server overview stats`,
      ],
    },
    giveaway: {
      name: "Giveaway",
      lines: [
        `\`${p}gstart <dur> <winners> <prize>\` — start a giveaway`,
        `\`${p}gend <messageID>\` — end a giveaway early`,
        `\`${p}greroll <messageID>\` — reroll winners`,
        `\`${p}glist\` — list active giveaways with end/reroll buttons`,
      ],
    },
    utility: {
      name: "Utility",
      lines: [
        `\`${p}userinfo [@user]\`  •  \`${p}serverinfo\`  •  \`${p}roleinfo @role\`  •  \`${p}botinfo\``,
        `\`${p}avatar [@user]\`  •  \`${p}ping\`  •  \`${p}color <hex>\``,
        `\`${p}snipe\` — last deleted  •  \`${p}es\` — last edited  •  \`${p}cs\`/\`${p}ces\` — clear`,
        `\`${p}firstmessage [@user]\`  •  \`${p}poll <question> | opt1 | opt2…\``,
        `\`${p}embed <title | desc>\`  •  \`${p}role add|remove @user @role\``,
        `\`${p}r <user> <role>\` — quick role toggle by name (e.g. \`${p}r test mod\`)`,
        `\`${p}steal <emoji> [name]\` — copy emoji to server  •  \`${p}rolecolor @role #hex\` — change role color`,
        `\`${p}calc <expression>\` — calculator  •  \`${p}urban <term>\` — Urban Dictionary`,
        `\`${p}remind <dur> <msg>\` — e.g. \`30m finish homework\`  •  \`${p}reminders\`  •  \`${p}delreminder <id>\``,
        `\`${p}afk [reason]\` — set AFK, auto-clears when you send a message`,
      ],
    },
    server: {
      name: "Server Features",
      lines: [
        `**Tickets**`,
        `\`${p}ticket setup #category [#log]\` — post a ticket panel  •  \`${p}ticket list\``,
        `\`${p}ticket panel description|color|button|refresh\` — customize panel`,
        `\`${p}ticket config staffrole|maxperuser|topics|view\` — configure system`,
        `\`${p}ticket blacklist add|remove|list\` — block users`,
        `\`${p}ticket add|remove @user\`  •  \`${p}ticket close [reason]\`  •  \`${p}ticket claim|unclaim\``,
        `\`${p}ticket rename <name>\`  •  \`${p}ticket transcript\``,
        `**Reaction Roles**`,
        `\`${p}reactrole create [#ch] <title>\` — create panel  •  \`${p}reactrole list\``,
        `\`${p}reactrole add <msgId> <emoji> @role [label]\`  •  \`${p}reactrole remove <msgId> @role\``,
        `**Starboard**`,
        `\`${p}starboard #channel [threshold]\` — setup  •  \`${p}starboard off\`  (default threshold: 3)`,
        `**Server Logs**`,
        `\`${p}serverlog #channel\` — log edits/deletes/joins/leaves  •  \`${p}serverlog off\``,
        `**Automod**`,
        `\`${p}automod view\`  •  \`${p}automod antispam on|off\`  •  \`${p}automod antiinvite on|off\``,
        `\`${p}automod antilinks on|off\`  •  \`${p}automod badwords add|remove|list\``,
        `\`${p}automod ignorechannel #ch\`  •  \`${p}automod ignorerole @role\``,
        `**Anti-Raid**`,
        `\`${p}antiraid on <joins> <windowSecs> <kick|ban|lockdown>\`  •  \`${p}antiraid off\``,
      ],
    },
    music: {
      name: "Music",
      lines: [
        `\`${p}play <query|URL>\` — search YouTube or paste a link to play`,
        `\`${p}skip\` — skip current track  •  \`${p}stop\` — stop & leave`,
        `\`${p}pause\`  •  \`${p}resume\`  •  \`${p}leave\``,
        `\`${p}queue\` — show the current queue`,
        `\`${p}nowplaying\` — show what's playing (with pause/skip/stop buttons)`,
        `\`${p}volume <1-150>\` — adjust playback volume`,
        `\`${p}loop [off|track|queue]\` — cycle loop mode`,
        `\`${p}shuffle\` — shuffle the queue`,
        `YouTube search, direct links, and playlist URLs are all supported.`,
      ],
    },
    setup: {
      name: "Setup & Custom",
      lines: [
        `\`${p}setup welcome #ch [msg]\` — welcome message`,
        `\`${p}setup goodbye #ch [msg]\` — goodbye message`,
        `\`${p}setup autorole @role\` — auto-assign role on join`,
        `\`${p}setup modlog #ch\` — mod log channel`,
        `\`${p}setup vanity <code> @role\` — vanity role`,
        `\`${p}setup levelup #ch\` — level-up announcement channel`,
        `\`${p}setup prefix <char>\` — change the bot prefix`,
        `\`${p}setup voicemaster <channel>\` — join-to-create voice channel`,
        `\`${p}setup view\` — show current config`,
        `_channel/category options accept a **#mention**, ID, or just the **name** typed as text_`,
        `\`${p}autorole @role\` — auto-give role on join  •  \`${p}autorole disable\` — remove`,
        `\`${p}cc create|delete|list\` — custom text commands with \`{user}\` \`{server}\` placeholders`,
        `\`${p}voicemaster setup\` — enable VoiceMaster with control panel`,
        `\`${p}br [name]\` — **boosters**: create a personal cosmetic role  •  \`${p}br color #hex\`  •  \`${p}br icon <emoji>\`  •  \`${p}br delete\``,
      ],
    },
  };

  const f = fields[category];
  return new EmbedBuilder()
    .setColor(0x2b2d31)
    .setAuthor({ name: `${botName}  •  ${c.label}`, iconURL: avatarURL })
    .setDescription(f.lines.join("\n"))
    .setFooter({ text: `prefix: ${prefix}  •  use the menu to switch categories` })
    .setTimestamp();
}
