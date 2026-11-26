import { Character } from '../guild.models';
import {
  Action,
  Boss,
  Card,
  Pane,
  RaidRoster,
  card,
  nameOf,
  noteBundle,
} from './assignment.models';

/** Numbered tanks, as many as the raid has. */
function tankRows(tanks: Character[]): Action[] {
  return tanks.map((caster, i) => ({ caster, target: `Tank ${i + 1}` }));
}

function tranquilizingShots(hunters: Character[]): Card {
  return card(
    'tranquilizingShot',
    'Tranquilizing Shot',
    hunters.map((caster, i) => ({
      caster,
      target: `Shot ${i + 1}`,
      icon: 'tranquilizingShot',
    })),
  );
}

/** Blackwing Lair, ported from the wow-raid-composition assignments. */
export function blackwingLairPane(raid: RaidRoster): Pane {
  const warriors = raid.pick('warrior', 'tank');
  const tanks = [...warriors, ...raid.pick('druid', 'tank')];
  const paladins = raid.pick('paladin', 'heal');
  const priests = raid.pick('priest', 'heal');
  const druids = raid.pick('druid', 'heal');
  const mages = raid.pick('mage', 'ranged');
  const hunters = raid.pick('hunter', 'ranged');
  const groups = raid.groups().map((_, i) => i + 1);
  const odd = groups.filter((g) => g % 2 === 1);
  const even = groups.filter((g) => g % 2 === 0);

  const boss = (key: string, title: string, cards: Card[], note?: string): Boss => ({
    key,
    icon: 'skull',
    title,
    cards,
    ...(note ? { note } : {}),
  });

  const sides: Action[] = [
    { caster: `Group ${odd.join(', ')}`, target: 'Vaelastrasz Side' },
    ...(even.length > 0 ? [{ caster: `Group ${even.join(', ')}`, target: 'Entrance Side' }] : []),
  ];
  const razorgoreTanks = tanks.map((caster, i) => ({
    caster,
    target: `Tank ${i + 1}. (${i % 2 === 0 ? 'Vaelastrasz Side' : 'Entrance Side'})`,
  }));
  const tankNames = tanks.map((tank) => tank.name);
  const razorgoreNote = [
    'Razorgore',
    `{!p:${tankNames.join(',')}}{g${odd.join('')}}Stay on Vaelastrasz side{/g}{/p}` +
      `{!p:${tankNames.join(',')}}{g${even.join('')}}Stay on Entrance side{/g}{/p}` +
      `{p:${tankNames.filter((_, i) => i % 2 === 0).join(',')}}Stay on Vaelastrasz side{/p}` +
      `{p:${tankNames.filter((_, i) => i % 2 === 1).join(',')}}Stay on Entrance side{/p}`,
    '{c:Warrior}DONT WASTE CDs ON BOSS{/c}',
  ].join('\n');

  const layOnHands = (paladin: Character | undefined): Card =>
    card('layOnHands', 'Paladin CDs', [
      { caster: paladin, target: 'Lay on Hands', icon: 'layOnHands' },
    ]);
  const layOnHandsNote = (title: string, paladin: Character | undefined) =>
    `${title}\n${nameOf(paladin)} - {spell:633} Lay on Hands`;

  const dispels: Action[] = [
    { caster: priests[priests.length - 3], target: 'Melee', icon: 'dispel' },
    { caster: priests[priests.length - 1], target: 'Ranged', icon: 'dispel' },
    { caster: paladins[1], target: 'Melee', icon: 'dispel' },
    { caster: paladins[2], target: 'Ranged', icon: 'dispel' },
    ...druids.map((caster): Action => ({ caster, target: 'Melee', icon: 'decurse' })),
    { caster: mages[0], target: 'Melee', icon: 'decurse' },
  ];
  const chromaggusNote = [
    'Chromaggus',
    ...dispels
      .filter((action) => action.caster)
      .sort((a, b) => (a.target === b.target ? 0 : a.target === 'Melee' ? -1 : 1))
      .map((action) => `${nameOf(action.caster)} - ${nameOf(action.target)}`),
  ].join('\n');

  const bosses = [
    boss(
      'razorgore',
      'Razorgore',
      [card('skull', 'Side', sides), card('skull', 'Tanks', razorgoreTanks)],
      razorgoreNote,
    ),
    boss(
      'vaelastrasz',
      'Vaelastrasz',
      [card('skull', 'Tanks', [{ caster: warriors[0], target: 'Tank' }]), layOnHands(paladins[0])],
      layOnHandsNote('Vaelastrasz', paladins[0]),
    ),
    boss(
      'broodlord',
      'Broodlord',
      [
        card(
          'skull',
          'Tanks',
          [0, 1, 2, 3].map((i) => ({ caster: tanks[i], target: `Tank ${i + 1}` })),
        ),
        layOnHands(paladins[1]),
      ],
      layOnHandsNote('Broodlord', paladins[1]),
    ),
    boss('firemaw', 'Firemaw', [
      card('skull', 'Tanks', [
        { caster: tanks[0], target: 'Tank 1' },
        { caster: tanks[1], target: 'Tank 2' },
        { caster: tanks[2], target: 'Backup Tank' },
        { caster: tanks[3], target: 'Backup Tank' },
      ]),
    ]),
    boss('ebonroc', 'Ebonroc', [card('skull', 'Tanks', tankRows(warriors))]),
    boss('flamegor', 'Flamegor', [
      card('skull', 'Tanks', tankRows(warriors)),
      tranquilizingShots(hunters),
    ]),
    boss(
      'chromaggus',
      'Chromaggus',
      [
        card('skull', 'Tanks', tankRows(warriors)),
        tranquilizingShots(hunters),
        card('dispel', 'Dispel/Remove Curse/Cleanse', dispels),
      ],
      chromaggusNote,
    ),
    boss('nefarian', 'Nefarian', [
      card('skull', 'Tanks', tankRows(tanks)),
      card('decurse', 'Decurse', [{ caster: mages[0], target: 'Backup decurse', icon: 'decurse' }]),
    ]),
  ];

  const dragonPacks = [
    'Dragon Packs',
    `1 - {spell:1161} ${nameOf(tanks[1])}`,
    `2 - {spell:1161} ${nameOf(tanks[2])}`,
    '3 - {spell:1161} Crab',
  ].join('\n');

  return {
    bosses,
    exports: [
      noteBundle([
        ['razorgore', razorgoreNote],
        ['vaelastrasz', layOnHandsNote('Vaelastrasz', paladins[0])],
        ['dragon packs', dragonPacks],
        ['broodlord', layOnHandsNote('Broodlord', paladins[1])],
        ['chromaggus', chromaggusNote],
      ]),
    ],
  };
}
