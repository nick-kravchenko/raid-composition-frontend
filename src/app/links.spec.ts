import { Composition, Guild } from './guild.models';
import { isUuid, shortUrl } from './links';

describe('links', () => {
  const guild = { code: 'x7kp2q' } as Guild;
  const composition = { number: 4 } as Composition;
  const guildId = 'b37e1fc5-d79a-4a74-823a-faae53e519a2';
  const compositionId = '26e0e5ac-137f-45d7-ab37-198bfc2f6d55';

  it('tells ids from short references', () => {
    expect(isUuid(guildId)).toBe(true);
    expect(isUuid('x7kp2q')).toBe(false);
    expect(isUuid('4')).toBe(false);
  });

  it('rewrites id links to short ones and keeps the rest of the address', () => {
    expect(
      shortUrl(
        `/guilds/${guildId}/compositions/${compositionId}/assignments/bt?raid=2`,
        guild,
        composition,
      ),
    ).toBe('/guilds/x7kp2q/compositions/4/assignments/bt?raid=2');
    expect(shortUrl(`/guilds/${guildId}/characters`, guild)).toBe('/guilds/x7kp2q/characters');
    expect(shortUrl(`/guilds/${guildId}/compositions`, guild, composition)).toBe(
      '/guilds/x7kp2q/compositions',
    );
  });
});
