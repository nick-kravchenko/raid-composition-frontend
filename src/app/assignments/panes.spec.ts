import { Character, CharacterRole, GameVersion } from '../guild.models';
import { Pane, RaidRoster, nameOf } from './assignment.models';
import { PANES } from './panes';

function character(
  name: string,
  className: string,
  spec: string,
  role: CharacterRole,
  userId: string | null = null,
): Character {
  return { id: name, name, class: className, spec, role, user_id: userId } as Character;
}

const roster = [
  character('Feral', 'druid', 'Feral', 'tank'),
  character('Prot', 'paladin', 'Protection', 'tank', 'me'),
  character('Holy', 'paladin', 'Holy', 'heal'),
  character('Resto', 'shaman', 'Restoration', 'heal'),
  character('Hunter', 'hunter', 'Survival', 'ranged'),
  character('Priest', 'priest', 'Holy', 'heal'),
  character('Frost', 'mage', 'Frost', 'ranged'),
  character('Rogue', 'rogue', 'Combat', 'melee'),
  character('Lock', 'warlock', 'Affliction', 'ranged'),
  character('Tree', 'druid', 'Restoration', 'heal'),
];

function build(
  key: string,
  slots: (Character | undefined)[],
  viewer?: string,
  game: GameVersion = 'classicann',
): Pane {
  return PANES.find((pane) => pane.key === key)!.build(new RaidRoster(slots, viewer), game);
}

function actions(pane: Pane, boss: string, title: string): string[] {
  return pane.bosses
    .find((b) => b.key === boss)!
    .cards.find((c) => c.title === title)!
    .actions.map((a) => `${nameOf(a.caster)} > ${nameOf(a.target)}`);
}

describe('assignment panes', () => {
  it('assigns Bloodlust and Misdirect only in The Burning Crusade', () => {
    const slots = [
      character('Totem', 'shaman', 'Enhancement', 'melee'),
      character('Bow', 'hunter', 'Marksmanship', 'ranged'),
    ];
    const tbc = build('raid-wide', slots);
    expect(actions(tbc, 'shamans', 'Bloodlust')).toEqual(['Totem > Bloodlust']);
    expect(actions(tbc, 'hunters', 'Misdirect')).toEqual(['Bow > Skull']);
    const forever = build('raid-wide', slots, undefined, 'forever');
    expect(forever.bosses.map((boss) => boss.key)).not.toContain('shamans');
    expect(forever.bosses.map((boss) => boss.key)).not.toContain('hunters');
  });

  it('splits buffs over the groups the raid really has', () => {
    const pane = build('raid-wide', roster);
    expect(actions(pane, 'druids', 'MotW')).toEqual(['Tree > Group 1', 'Tree > Group 2']);
    expect(actions(pane, 'hunters', 'Misdirect')).toEqual(['Hunter > Skull']);
  });

  it('assigns tanks and their healers by class', () => {
    expect(actions(build('raid-wide', roster), 'tanks', 'Target to heal (2 mobs)')).toEqual([
      'Holy > Feral',
      'Priest > Feral',
      'Resto > Prot',
      'Tree > Prot',
    ]);
  });

  it('reads Magtheridon clickers from the end of each group', () => {
    const slots = Array.from({ length: 25 }, (_, i) =>
      character(`P${i}`, 'mage', 'Fire', 'ranged'),
    );
    const pane = build('t4', slots);
    expect(actions(pane, 'magtheridon', 'Skull Clicks')).toEqual([
      'P24 > Click 1',
      'P23 > Click 2',
      'P22 > Click 3',
      'P21 > Click 4',
    ]);
    expect(pane.exports[1].text).toBe(
      '1-P24,P19,P14,P9,P4,2-P23,P18,P13,P8,P3,3-P22,P17,P12,P7,P2,4-P21,P16,P11,P6,P1',
    );
  });

  it('shows every click only to the viewer, or to everyone without one', () => {
    expect(build('t4', roster, 'me').exports[0].text).toContain('{p:Prot}{skull} ');
    expect(build('t4', roster, 'other').exports[0].text).not.toContain('{p:Prot}{skull} ');
  });

  it('keeps the note format of Karathress', () => {
    const boss = build('ssc', roster).bosses.find((b) => b.key === 'karathress')!;
    expect(boss.note).toBe(
      [
        'Fathom-Lord Karathress',
        '',
        '{skull} Tidalvess - Prot + Hunter + Resto + Holy',
        '{cross} Sharkkis - Prot + Resto + Holy',
        '{square} Karathress - Feral + Priest',
        '{moon} Caribdis - ',
      ].join('\n'),
    );
  });

  it('bundles the notes of a raid as JSON and exports interrupts', () => {
    const pane = build('bt', roster);
    expect(Object.keys(JSON.parse(pane.exports[0].text))[0]).toBe("1. high warlord naj'entus");
    const reliquary = pane.bosses.find((b) => b.key === 'reliquary')!;
    expect(reliquary.cards.find((c) => c.export)!.export!.text).toBe('1:Rogue');
  });

  it.each(PANES.map((pane) => pane.key))('%s copes with any roster', (key) => {
    for (const size of [10, 20, 25, 40])
      for (const filled of [0, 1, 3, roster.length]) {
        const slots = Array.from({ length: size }, (_, i) => (i < filled ? roster[i] : undefined));
        const pane = build(key, slots);
        const text = [...pane.exports.map((e) => e.text), ...pane.bosses.map((b) => b.note ?? '')];
        expect(text.join('\n')).not.toMatch(/undefined|NaN/);
      }
  });

  it('plans Blackwing Lair from roles, without fixed player names', () => {
    const slots = [
      character('Wall', 'warrior', 'Protection', 'tank'),
      character('Bear', 'druid', 'Feral', 'tank'),
      character('Light', 'paladin', 'Holy', 'heal'),
      character('Bow', 'hunter', 'Marksmanship', 'ranged'),
      character('Frost', 'mage', 'Frost', 'ranged'),
      ...Array(5).fill(undefined),
      character('Tree', 'druid', 'Restoration', 'heal'),
    ];
    const pane = build('bwl', slots, undefined, 'forever');
    expect(actions(pane, 'razorgore', 'Side')).toEqual([
      'Group 1, 3 > Vaelastrasz Side',
      'Group 2 > Entrance Side',
    ]);
    expect(actions(pane, 'vaelastrasz', 'Paladin CDs')).toEqual(['Light > Lay on Hands']);
    expect(actions(pane, 'flamegor', 'Tranquilizing Shot')).toEqual(['Bow > Shot 1']);
    expect(actions(pane, 'nefarian', 'Tanks')).toEqual(['Wall > Tank 1', 'Bear > Tank 2']);
    expect(actions(pane, 'nefarian', 'Decurse')).toEqual(['Frost > Backup decurse']);
    expect(pane.exports[0].text).toContain('Light - {spell:633} Lay on Hands');
  });
});
