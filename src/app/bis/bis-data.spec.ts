import { BisEntry, bisSpecFor, isBis } from './bis-data';

describe('best-in-slot data', () => {
  it('finds the list for a character, telling feral roles apart', () => {
    const pick = (cls: string, spec: string, role: 'tank' | 'melee' | 'heal' | 'ranged') =>
      bisSpecFor({ class: cls, spec, role, game_version: 'classicann' })?.id ?? null;

    expect(pick('WARRIOR', 'Fury', 'melee')).toBe('warrior-fury');
    expect(pick('druid', 'Feral', 'tank')).toBe('druid-bear');
    expect(pick('druid', 'Feral', 'melee')).toBe('druid-cat');
    expect(pick('rogue', 'Combat', 'melee')).toBe('rogue');
    expect(pick('priest', 'Discipline', 'heal')).toBeNull();
    const forever = (cls: string, spec: string) =>
      bisSpecFor({ class: cls, spec, role: 'melee', game_version: 'forever' })?.id ?? null;
    expect(forever('warrior', 'Fury')).toBe('warrior-fury');
    expect(forever('rogue', 'Combat')).toBe('rogue-combat');
    expect(forever('rogue', 'Assassination')).toBeNull();
  });

  it('counts a ring or trinket as best in either of its slots', () => {
    const list: BisEntry[] = [
      { slot: 'ring2', item: { id: 7, name: 'Band', source: '' } },
      { slot: 'mainhand2h', item: { id: 9, name: 'Axe', source: '' } },
    ];

    expect(isBis(list, 'ring1', 7)).toBe(true);
    expect(isBis(list, 'mainhand', 9)).toBe(true);
    expect(isBis(list, 'trinket1', 7)).toBe(false);
  });
});
