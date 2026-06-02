import { Message, EmbedBuilder } from "discord.js";
import {
  getCasesInv, removeCase, rollCaseReward, CASE_TYPES,
  addAnimal, getEconomyUser, setEconomyUser, getCaseTypeById,
} from "../../store.js";

const C = { main: 0x2b2d31, gold: 0xf0b132, green: 0x27ae60, red: 0xc0392b };

const RARITY_STARS: Record<string, string> = {
  common: "○", uncommon: "◐", rare: "●", epic: "◉", legendary: "★",
};

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

// ── ,cases ────────────────────────────────────────────────────────────────

export async function handleCases(message: Message): Promise<void> {
  if (!message.guildId) return;
  const target = message.mentions.users.first() ?? message.author;
  const cases = getCasesInv(target.id, message.guildId);

  if (cases.size === 0) {
    const isSelf = target.id === message.author.id;
    await reply(message, `${isSelf ? "you have" : `${target.username} has`} no cases. buy them with \`,shop\` or earn them by leveling up!`);
    return;
  }

  const lines: string[] = [];
  cases.forEach(({ caseType, count }) => {
    lines.push(`${caseType.emoji} **${caseType.name}** ×${count}`);
  });

  const embed = new EmbedBuilder()
    .setColor(C.main)
    .setAuthor({ name: `${target.username}'s cases`, iconURL: target.displayAvatarURL() })
    .setDescription(lines.join("\n"))
    .setFooter({ text: "open with ,open <case type>  •  e.g. ,open common" });

  await reply(message, { embeds: [embed] });
}

// ── ,open <type> ──────────────────────────────────────────────────────────

const ALIASES: Record<string, string> = {
  common:    "common_case",
  rare:      "rare_case",
  epic:      "epic_case",
  legendary: "legendary_case",
  common_case:    "common_case",
  rare_case:      "rare_case",
  epic_case:      "epic_case",
  legendary_case: "legendary_case",
};

export async function handleOpen(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const { id: userId, guildId } = { id: message.author.id, guildId: message.guildId };

  const input = args[0]?.toLowerCase();
  if (!input) {
    await reply(message, "usage: `,open <case type>`\ntypes: `common`, `rare`, `epic`, `legendary`");
    return;
  }

  const caseId = ALIASES[input] ?? ALIASES[input.replace(/_?case$/i, "")] ?? null;
  if (!caseId) {
    await reply(message, `unknown case type \`${input}\`. valid: \`common\`, \`rare\`, \`epic\`, \`legendary\``);
    return;
  }

  const ct = getCaseTypeById(caseId);
  if (!ct) { await reply(message, "invalid case type."); return; }

  const removed = removeCase(userId, guildId, caseId);
  if (!removed) {
    await reply(message, `you don't have a **${ct.name}**. buy one with \`,shop\` or level up to earn one!`);
    return;
  }

  const reward = rollCaseReward(ct);

  let resultLine: string;
  let color = ct.color;

  if (reward.type === "coins") {
    const eco = getEconomyUser(userId, guildId);
    setEconomyUser(userId, guildId, { balance: eco.balance + reward.amount });
    resultLine = `💰  **${reward.amount.toLocaleString()} coins** added to your wallet!`;
    color = C.gold;
  } else {
    const a = reward.animal;
    addAnimal(userId, guildId, a.id);
    const star = RARITY_STARS[a.rarity] ?? "○";
    resultLine = `${a.emoji}  **${a.name}** — ${star} \`${a.rarity}\`  (worth ${a.value.toLocaleString()} coins)\nadded to your zoo!`;
    color = { common: 0x95a5a6, uncommon: 0x2ecc71, rare: 0x3498db, epic: 0x9b59b6, legendary: 0xf1c40f }[a.rarity] ?? ct.color;
  }

  const embed = new EmbedBuilder()
    .setColor(color)
    .setAuthor({ name: `opening ${ct.emoji} ${ct.name}…`, iconURL: message.author.displayAvatarURL() })
    .setDescription(resultLine)
    .setTimestamp();

  await reply(message, { embeds: [embed] });
}
