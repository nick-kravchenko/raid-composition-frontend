import {
  Action,
  Boss,
  Card,
  Pane,
  RaidRoster,
  card,
  nameOf,
  noteBundle,
  spacedNote,
  tankHealerNote,
} from './assignment.models';

function alar(raid: RaidRoster): Card[] {
  const druids = raid.pick('druid', 'tank');
  const paladin = raid.pick('paladin', 'tank')[0];
  return [
    card('skull', 'P1 Platform Tanks', [
      { caster: raid.protectionPaladin(), target: 'Platform Tank #1' },
      { caster: druids[0], target: 'Platform Tank #2' },
      { caster: druids[1], target: 'Platform Tank #3' },
    ]),
    card('alar', "P1 Ember of Al'ar", [{ caster: paladin, target: 'Ember Tank' }]),
    card('sunderArmor', 'P2 Melt Armor Swap', [
      { caster: druids[0], target: 'Tank #1' },
      { caster: druids[1], target: 'Tank #2' },
    ]),
    card('alar', 'P2 Ember Adds', [{ caster: paladin, target: 'Ember adds' }]),
  ];
}

function voidReaver(raid: RaidRoster): { cards: Card[]; note: string } {
  const tanks = [...raid.pick('paladin', 'tank'), ...raid.pick('druid', 'tank')];
  const hunters = raid.pick('hunter', 'ranged');
  const huntersOf = (tank: number) => hunters.filter((_, i) => i % tanks.length === tank);
  const cards = [
    card(
      'knockAway',
      'Knock Away Rotation',
      tanks.map((caster, i) => ({ caster, target: `Tank ${i + 1}` })),
    ),
  ];
  if (hunters.length > 0)
    cards.push(
      card(
        'hunter',
        'Hunters (max range)',
        tanks.flatMap((target, i) => huntersOf(i).map((caster) => ({ caster, target }))),
      ),
    );
  const note = [
    'Void Reaver',
    '',
    'Knock Away Rotation',
    ...tanks.map(
      (tank, i) => `Tank ${i + 1} - ${[tank, ...huntersOf(i)].map((c) => c.name).join(' + ')}`,
    ),
  ].join('\n');
  return { cards, note };
}

function solarian(raid: RaidRoster): { cards: Card[]; note: string } {
  const tank =
    raid.protectionPaladin() ?? raid.pick('druid', 'tank')[0] ?? raid.pick('paladin', 'tank')[0];
  return {
    cards: [card('skull', 'Main Tank', [{ caster: tank, target: 'Main Tank', icon: 'skull' }])],
    note: ['High Astromancer Solarian', '', `${nameOf(tank)} -> Main Tank`].join('\n'),
  };
}

function kaelthas(raid: RaidRoster): { cards: Card[]; note: string } {
  const druids = raid.pick('druid', 'tank');
  const paladin = raid.pick('paladin', 'tank')[0];
  const hunters = raid.pick('hunter', 'ranged');
  const [healer1, healer2, healer3, healer4] = raid.tankHealers();
  const capernianTank = raid
    .pick('warlock', 'ranged')
    .reverse()
    .find((c) => c.spec === 'Destruction');
  const sanguinarTank = druids[0] ?? paladin ?? 'Sanguinar tank';
  const telonicusTank = druids[1] ?? paladin ?? 'Telonicus tank';
  const bow = 'Bow (Netherstrand Longbow )';
  const axe = 'Axe (Devastation)';
  const others = 'All other weapons';

  const p1: Action[] = [
    { caster: sanguinarTank, target: 'Sanguinar', icon: 'cross' },
    { caster: capernianTank, target: 'Capernian', icon: 'square' },
    {
      caster: raid.protectionPaladin() ?? paladin,
      target: 'Capernian (Conflagration)',
      icon: 'protection',
    },
    { caster: telonicusTank, target: 'Telonicus', icon: 'moon' },
  ];
  const p2: Action[] = [
    { caster: druids[0] ?? 'Axe tank', target: axe },
    { caster: healer1, target: axe, icon: 'holyLight' },
    { caster: hunters[hunters.length - 1], target: bow, icon: 'hunter' },
    { caster: healer3, target: bow, icon: 'holyLight' },
    { caster: paladin ?? 'Weapons tank', target: others, icon: 'protection' },
    { caster: healer2, target: others, icon: 'holyLight' },
    { caster: healer4, target: others, icon: 'holyLight' },
  ];
  const duo = (tank: Action['caster'], healer: Action['caster']) =>
    `${nameOf(tank)} + ${nameOf(healer)}`;
  const p3: Action[] = [
    { caster: duo(sanguinarTank, healer1), target: 'Sanguinar', icon: 'cross' },
    { caster: duo(capernianTank, healer3), target: 'Capernian', icon: 'square' },
    { caster: duo(telonicusTank, healer2), target: 'Telonicus', icon: 'moon' },
  ];

  const weapon = (target: string) =>
    `${target} - ` +
    p2
      .filter((a) => a.target === target)
      .map((a) => nameOf(a.caster))
      .filter((name) => name !== '-')
      .join(' + ');
  const note = [
    "Kael'thas Sunstrider",
    '',
    'P1 Advisors Assignments',
    ...p1.map((a) => `${nameOf(a.caster)} -> ${nameOf(a.target)}`),
    '',
    'P2 Weapon Phase - Tanks',
    weapon(axe),
    weapon(bow),
    weapon(others),
    '',
    'P3 Advisors Assignments',
    ...p3.map((a) => `${nameOf(a.target)} - ${nameOf(a.caster)}`),
  ].join('\n');

  return {
    cards: [
      card('skull', 'P1 Advisors Assignments', p1),
      card('skull', 'P2 Weapon Phase - Tanks', p2),
      card('skull', 'P3 Advisors Assignments', p3),
    ],
    note,
  };
}

export function tkPane(raid: RaidRoster): Pane {
  const alarCards = alar(raid);
  const bosses = {
    alar: {
      key: 'alar',
      icon: 'alar',
      title: "Al'ar",
      cards: alarCards,
      note: spacedNote("Al'ar", alarCards),
    },
    voidReaver: {
      key: 'void-reaver',
      icon: 'voidReaver',
      title: 'Void Reaver',
      ...voidReaver(raid),
    },
    solarian: {
      key: 'solarian',
      icon: 'solarian',
      title: 'High Astromancer Solarian',
      ...solarian(raid),
    },
    kaelthas: {
      key: 'kaelthas',
      icon: 'kaelthas',
      title: "Kael'thas Sunstrider",
      ...kaelthas(raid),
    },
  } satisfies Record<string, Boss>;

  return {
    bosses: Object.values(bosses),
    exports: [
      noteBundle([
        ['tank/heal', tankHealerNote(raid)],
        ['alar', bosses.alar.note],
        ['solarian', bosses.solarian.note],
        ['void reaver', bosses.voidReaver.note],
        ["kael'thas", bosses.kaelthas.note],
      ]),
    ],
  };
}
