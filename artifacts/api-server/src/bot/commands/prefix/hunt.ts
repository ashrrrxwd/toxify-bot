import { Message, EmbedBuilder } from "discord.js";
import {
  isOnHuntCooldown, getHuntCooldownMs, setHuntCooldown,
  rollAnimal, addAnimal, getAnimals, removeAnimals,
  setEconomyUser, getEconomyUser, hasInventoryItem, ANIMALS,
} from "../../store.js";

const C = { main: 0x2b2d31, gold: 0xf0b132, green: 0x27ae60, red: 0xc0392b };

const RARITY_COLORS: Record<string, number> = {
  common: 0x95a5a6, uncommon: 0x2ecc71, rare: 0x3498db, epic: 0x9b59b6, legendary: 0xf1c40f,
};

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

// ── ,hunt ─────────────────────────────────────────────────────────────────

export async function handleHunt(message: Message): Promise<void> {
  if (!message.guildId) return;
  const { id: userId, guildId } = { id: message.author.id, guildId: message.guildId };

  if (isOnHuntCooldown(userId, guildId)) {
    const ms = getHuntCooldownMs(userId, guildId);
    const secs = Math.ceil(ms / 1000);
    await reply(message, `you're tired — hunt again in **${secs}s**.`);
    return;
  }

  setHuntCooldown(userId, guildId);

  const hasLucky = hasInventoryItem(userId, guildId, "lucky_coin");
  const count = hasLucky ? Math.floor(Math.random() * 2) + 2 : 1; // 1 normally, 2-3 with lucky
  const found: ReturnType<typeof rollAnimal>[] = [];
  for (let i = 0; i < count; i++) found.push(rollAnimal());

  for (const a of found) addAnimal(userId, guildId, a.id);

  const lines = found.map((a) => {
    const stars = { common: "○", uncommon: "◐", rare: "●", epic: "◉", legendary: "★" };
    return `${a.emoji} **${a.name}** — ${stars[a.rarity]} \`${a.rarity}\`  (worth ${a.value.toLocaleString()} coins)`;
  });

  const rarities = found.map((a) => a.rarity);
  const bestRarity = ["legendary", "epic", "rare", "uncommon", "common"].find((r) => rarities.includes(r as any)) ?? "common";
  const color = RARITY_COLORS[bestRarity];

  const embed = new EmbedBuilder()
    .setColor(color)
    .setAuthor({ name: `${message.author.username} went hunting`, iconURL: message.author.displayAvatarURL() })
    .setDescription(lines.join("\n"))
    .setFooter({ text: `sell with ,sell animals  •  view with ,zoo${hasLucky ? "  •  lucky coin bonus!" : ""}` })
    .setTimestamp();

  await reply(message, { embeds: [embed] });
}

// ── ,zoo ──────────────────────────────────────────────────────────────────

export async function handleZoo(message: Message): Promise<void> {
  if (!message.guildId) return;
  const target = message.mentions.users.first() ?? message.author;
  const animals = getAnimals(target.id, message.guildId);

  if (animals.size === 0) {
    await reply(message, `${target.id === message.author.id ? "you have" : `${target.username} has`} no animals yet — use \`,hunt\` to find some!`);
    return;
  }

  const byRarity: Record<string, string[]> = { legendary: [], epic: [], rare: [], uncommon: [], common: [] };
  let totalValue = 0;
  animals.forEach(({ animal, count }) => {
    byRarity[animal.rarity].push(`${animal.emoji} **${animal.name}** ×${count}`);
    totalValue += animal.value * count;
  });

  const sections: string[] = [];
  const labelMap = { legendary: "★ legendary", epic: "◉ epic", rare: "● rare", uncommon: "◐ uncommon", common: "○ common" };
  for (const [r, items] of Object.entries(byRarity)) {
    if (items.length > 0) sections.push(`**${labelMap[r as keyof typeof labelMap]}**\n${items.join("  ·  ")}`);
  }

  const embed = new EmbedBuilder()
    .setColor(C.main)
    .setAuthor({ name: `${target.username}'s zoo`, iconURL: target.displayAvatarURL() })
    .setDescription(sections.join("\n\n"))
    .setFooter({ text: `total sell value: ${totalValue.toLocaleString()} coins` });

  await reply(message, { embeds: [embed] });
}

// ── ,sell ─────────────────────────────────────────────────────────────────

export async function handleSell(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const { id: userId, guildId } = { id: message.author.id, guildId: message.guildId };

  const target = (args[0] ?? "").toLowerCase();

  if (!target || target === "animals" || target === "all") {
    const animals = getAnimals(userId, guildId);
    if (animals.size === 0) { await reply(message, "you have no animals to sell."); return; }
    const coins = removeAnimals(userId, guildId);
    const eco = getEconomyUser(userId, guildId);
    setEconomyUser(userId, guildId, { balance: eco.balance + coins });
    await reply(message, {
      embeds: [new EmbedBuilder().setColor(C.gold)
        .setDescription(`sold all animals for **${coins.toLocaleString()}** coins  🏷️`)],
    });
    return;
  }

  // Sell specific animal by name or id
  const animalMatch = ANIMALS.find((a) => a.id === target || a.name.toLowerCase() === target);
  if (!animalMatch) { await reply(message, `unknown animal \`${target}\`. use \`,zoo\` to see your animals.`); return; }

  const animals = getAnimals(userId, guildId);
  const entry = animals.get(animalMatch.id);
  if (!entry || entry.count === 0) { await reply(message, `you don't have any ${animalMatch.emoji} **${animalMatch.name}**.`); return; }

  const coins = removeAnimals(userId, guildId, animalMatch.id);
  const eco = getEconomyUser(userId, guildId);
  setEconomyUser(userId, guildId, { balance: eco.balance + coins });
  await reply(message, {
    embeds: [new EmbedBuilder().setColor(C.gold)
      .setDescription(`sold ${entry.count}× ${animalMatch.emoji} **${animalMatch.name}** for **${coins.toLocaleString()}** coins`)],
  });
}
