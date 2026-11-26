import { Composition, Guild } from './guild.models';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Older links name guilds and compositions by id; current ones by code and number. */
export function isUuid(ref: string): boolean {
  return UUID.test(ref);
}

export function guildLink(guild: Guild): string[] {
  return ['/guilds', guild.code];
}

export function compositionLink(guild: Guild, composition: Composition): string[] {
  return [...guildLink(guild), 'compositions', String(composition.number)];
}

/**
 * The same page with the guild, and the composition when given, named by their short references,
 * so an older id link settles on the address people should share.
 */
export function shortUrl(url: string, guild: Guild, composition?: Composition): string {
  const withGuild = url.replace(/^\/guilds\/[^/?#]+/, `/guilds/${guild.code}`);
  return composition
    ? withGuild.replace(/(^\/guilds\/[^/?#]+\/compositions\/)[^/?#]+/, `$1${composition.number}`)
    : withGuild;
}
