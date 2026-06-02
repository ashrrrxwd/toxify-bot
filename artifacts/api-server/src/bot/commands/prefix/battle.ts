import { Message, EmbedBuilder, GuildMember } from "discord.js";
import {
  setPendingBattle, findBattleByTarget, deletePendingBattle,
  getEconomyUser, setEconomyUser, getUserXP, getLevelFromXP,
} from "../../store.js";

const C = { main: 0x2b2d31, gold: 0xf0b132, green: 0x27ae60, red: 0xc0392b };

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

// ── ,battle @user [bet] ────────────────────────────────────────────────────

export async function handleBattle(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const guildId = message.guildId;
  const challenger = message.author;
  const target = message.mentions.users.first();

  if (!target) { await reply(message, "usage: `,battle @user [bet]`"); return; }
  if (target.id === challenger.id) { await reply(message, "you can't battle yourself."); return; }
  if (target.bot) { await reply(message, "you can't battle a bot."); return; }

  const betRaw = args.find((a) => /^\d+$/.test(a));
  const bet = betRaw ? parseInt(betRaw) : 0;

  if (bet > 0) {
    const challengerEco = getEconomyUser(challenger.id, guildId);
    if (challengerEco.balance < bet) {
      await reply(message, `you only have **${challengerEco.balance.toLocaleString()}** coins in your wallet.`);
      return;
    }
    const targetEco = getEconomyUser(target.id, guildId);
    if (targetEco.balance < bet) {
      await reply(message, `${target.username} only has **${targetEco.balance.toLocaleString()}** coins — lower the bet.`);
      return;
    }
  }

  setPendingBattle({
    challengerId: challenger.id,
    targetId: target.id,
    guildId,
    bet,
    expiresAt: Date.now() + 60_000,
  });

  const embed = new EmbedBuilder()
    .setColor(C.gold)
    .setAuthor({ name: "⚔️ battle challenge", iconURL: challenger.displayAvatarURL() })
    .setDescription(
      `${challenger} has challenged ${target} to a battle!\n\n` +
      (bet > 0 ? `**Bet:** ${bet.toLocaleString()} coins each\n\n` : "") +
      `${target}, type \`,accept\` to fight or \`,deny\` to back down.\n*expires in 60s*`,
    )
    .setTimestamp();

  await reply(message, { embeds: [embed] });
}

// ── ,accept ───────────────────────────────────────────────────────────────

export async function handleAccept(message: Message): Promise<void> {
  if (!message.guildId) return;
  const guildId = message.guildId;
  const accepter = message.author;

  const battle = findBattleByTarget(guildId, accepter.id);
  if (!battle) { await reply(message, "you have no pending battle challenges."); return; }
  deletePendingBattle(guildId, battle.challengerId);

  const challengerXP = getUserXP(battle.challengerId, guildId);
  const accepterXP  = getUserXP(accepter.id, guildId);
  const challengerLvl = getLevelFromXP(challengerXP.xp);
  const accepterLvl   = getLevelFromXP(accepterXP.xp);

  // 50% base + up to ±15% per level delta (capped at 5-level diff)
  const lvlDelta = Math.max(-5, Math.min(5, challengerLvl - accepterLvl));
  const challengerWinChance = 0.50 + lvlDelta * 0.03;
  const challengerWins = Math.random() < challengerWinChance;

  const winnerId  = challengerWins ? battle.challengerId : accepter.id;
  const loserId   = challengerWins ? accepter.id : battle.challengerId;
  const winnerTag = challengerWins ? `<@${battle.challengerId}>` : `<@${accepter.id}>`;
  const loserTag  = challengerWins ? `<@${accepter.id}>` : `<@${battle.challengerId}>`;

  let resultLine = "";
  if (battle.bet > 0) {
    const winnerEco = getEconomyUser(winnerId, guildId);
    const loserEco  = getEconomyUser(loserId, guildId);
    const safeBet   = Math.min(battle.bet, loserEco.balance);
    setEconomyUser(winnerId, guildId, { balance: winnerEco.balance + safeBet });
    setEconomyUser(loserId,  guildId, { balance: Math.max(0, loserEco.balance - safeBet) });
    resultLine = `\n${winnerTag} wins **${safeBet.toLocaleString()}** coins from ${loserTag}  💰`;
  }

  // Battle narration lines
  const actions = [
    "landed a devastating combo",
    "dodged every attack and struck back",
    "unleashed an ultimate move",
    "outsmarted their opponent",
    "called in a critical hit",
  ];
  const action = actions[Math.floor(Math.random() * actions.length)];

  const embed = new EmbedBuilder()
    .setColor(challengerWins ? C.green : C.red)
    .setAuthor({ name: "⚔️ battle result" })
    .setDescription(
      `**<@${battle.challengerId}> vs <@${accepter.id}>**\n\n` +
      `${winnerTag} **${action}** and won the battle!${resultLine}`,
    )
    .setFooter({ text: `lvl ${challengerLvl} vs lvl ${accepterLvl}` })
    .setTimestamp();

  await reply(message, { embeds: [embed] });
}

// ── ,deny ─────────────────────────────────────────────────────────────────

export async function handleDeny(message: Message): Promise<void> {
  if (!message.guildId) return;
  const battle = findBattleByTarget(message.guildId, message.author.id);
  if (!battle) { await reply(message, "you have no pending battle challenges."); return; }
  deletePendingBattle(message.guildId, battle.challengerId);
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.red)
      .setDescription(`<@${message.author.id}> declined the battle challenge from <@${battle.challengerId}>.`)],
  });
}
