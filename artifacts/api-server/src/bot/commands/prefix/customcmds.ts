import { Message, EmbedBuilder, PermissionFlagsBits } from "discord.js";
import { setCustomCommand, deleteCustomCommand, listCustomCommands } from "../../store.js";

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

const RESERVED = new Set([
  "ban","kick","mute","unmute","warn","warnings","warns","purge","clear","prune","unban",
  "slowmode","sm","lock","unlock","balance","bal","wallet","daily","work","deposit","dep",
  "withdraw","with","rob","leaderboard","lb","top","give","pay","coinflip","cf","flip",
  "slots","slot","8ball","eightball","rps","gstart","gend","greroll","glist","giveaway",
  "rank","level","xp","xplb","ranklist","toplevel","stats","su","sstats","serverstats",
  "userinfo","ui","whois","serverinfo","si","guild","avatar","av","pfp","ping","snipe","s","clearsnipe","cs",
  "role","setup","embed","help","h","cmds","commands","voicemaster","vm","cc","afk",
  "pp","iq","gay","ship","rate","mock","reverse","uwu","clap","joke","fact","wyr","truth",
  "dare","tictactoe","ttt","softban","tempban","nick","dehoist","modlogs","blackjack","bj",
  "shop","buy","inventory","inv","roleinfo","botinfo","color","firstmessage","poll",
]);

export async function handleCC(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const sub = args[0]?.toLowerCase();

  if (!sub || sub === "list") {
    const cmds = listCustomCommands(message.guildId);
    const embed = new EmbedBuilder().setColor(0x5865f2).setTitle("📝 Custom Commands")
      .setDescription(cmds.length === 0
        ? "No custom commands yet. Use `,cc create <name> <response>` to add one."
        : cmds.map((c) => `\`${c}\``).join(", "))
      .setFooter({ text: `${cmds.length} command(s)` });
    await reply(message, { embeds: [embed] }); return;
  }

  if (!message.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
    await reply(message, "❌ You need **Manage Server** permission to create/delete custom commands."); return;
  }

  if (sub === "create" || sub === "add") {
    const name = args[1]?.toLowerCase();
    const response = args.slice(2).join(" ");
    if (!name || !response) { await reply(message, "Usage: `,cc create <name> <response>`"); return; }
    if (name.length > 20) { await reply(message, "❌ Command name must be 20 characters or less."); return; }
    if (RESERVED.has(name)) { await reply(message, `❌ \`${name}\` is a reserved command name.`); return; }
    setCustomCommand(message.guildId, name, response);
    await reply(message, `✅ Custom command \`${name}\` created!`); return;
  }

  if (sub === "delete" || sub === "remove" || sub === "del") {
    const name = args[1]?.toLowerCase();
    if (!name) { await reply(message, "Usage: `,cc delete <name>`"); return; }
    const deleted = deleteCustomCommand(message.guildId, name);
    await reply(message, deleted ? `✅ Deleted custom command \`${name}\`.` : `❌ No command named \`${name}\` found.`); return;
  }

  await reply(message, "Usage: `,cc list` | `,cc create <name> <response>` | `,cc delete <name>`");
}
