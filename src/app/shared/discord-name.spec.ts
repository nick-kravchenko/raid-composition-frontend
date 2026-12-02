import { discordName, stripEmoji } from './discord-name';

describe('discord names', () => {
  it('removes emoji, including joined, toned, flag and keycap sequences', () => {
    expect(stripEmoji('🔥 Roomba 🔥')).toBe('Roomba');
    expect(stripEmoji('Roomba👨‍👩‍👧')).toBe('Roomba');
    expect(stripEmoji('👍🏽Cheezy')).toBe('Cheezy');
    expect(stripEmoji('Livo 🇺🇦 Pravo')).toBe('Livo Pravo');
    expect(stripEmoji('Tank 1️⃣')).toBe('Tank 1');
    expect(stripEmoji('❤️ Heal ☀︎')).toBe('Heal');
  });

  it('keeps letters, digits and punctuation of every script', () => {
    expect(stripEmoji('Ïzhachok | Тест-123 [GM] ★')).toBe('Ïzhachok | Тест-123 [GM] ★');
    expect(stripEmoji('名前#2')).toBe('名前#2');
  });

  it('falls through names that are only emoji', () => {
    expect(discordName('🔥🔥', null, 'Cheezy')).toBe('Cheezy');
    expect(discordName(undefined, '  ', '🎉')).toBeNull();
  });
});
