import { Guild, GuildBasedChannel, ChannelType } from "discord.js";

const norm = (s: string): string => s.toLowerCase().replace(/[-_\s]+/g, " ").trim();

/**
 * Resolve a channel/category from free-form user input.
 * Accepts a `<#id>` mention, a raw snowflake ID, or a channel name
 * (case-insensitive, ignoring dashes/underscores/spacing). When `types` is
 * provided, only channels of those types are considered — this lets callers
 * resolve a voice channel or a category by name even though Discord can't
 * mention those the way it mentions text channels.
 */
export function resolveChannel(
  guild: Guild,
  query: string | undefined,
  types?: ChannelType[],
): GuildBasedChannel | undefined {
  if (!query) return undefined;
  const trimmed = query.trim();
  if (!trimmed) return undefined;

  const matches = (c: GuildBasedChannel): boolean => !types || types.includes(c.type);

  // Mention <#id> or raw snowflake
  const idMatch = trimmed.match(/^<#(\d+)>$/) ?? trimmed.match(/^(\d{17,20})$/);
  if (idMatch) {
    const ch = guild.channels.cache.get(idMatch[1]);
    if (ch && matches(ch)) return ch;
  }

  const exact = trimmed.toLowerCase();
  const nq = norm(trimmed);
  const pool = [...guild.channels.cache.values()].filter(matches);

  return (
    pool.find((c) => c.name.toLowerCase() === exact) ??
    pool.find((c) => norm(c.name) === nq) ??
    pool.find((c) => norm(c.name).includes(nq))
  );
}
