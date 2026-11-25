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
  pairUp,
  positionNote,
  spacedNote,
  tankHealerNote,
} from './assignment.models';

/** Slots that form the middle group: the last of group 3 and all of group 4. */
const MIDDLE_SLOTS = [14, 20] as const;

const present = (c: Character | undefined): c is Character => !!c;

interface Position {
  label: string;
  members: Character[];
}

function rangedPositions(raid: RaidRoster): [Position, Position, Position] {
  const middle = raid.slots.slice(...MIDDLE_SLOTS).filter(present);
  const healers = [
    ...raid.pick('shaman', 'heal'),
    ...raid.pick('priest', 'heal'),
    ...raid.pick('paladin', 'heal'),
    ...raid.pick('druid', 'heal'),
  ];
  const left = raid.withRole('ranged').filter((c) => c.class !== 'hunter' && !middle.includes(c));
  return [
    { label: 'Left', members: [...left, ...healers.filter((_, i) => i % 2 === 0)] },
    { label: 'Middle', members: middle.filter((c) => c.role !== 'heal') },
    {
      label: 'Right',
      members: [...raid.pick('hunter', 'ranged'), ...healers.filter((_, i) => i % 2 === 1)],
    },
  ];
}

function hydross(raid: RaidRoster): Card[] {
  const melee = [
    ...raid.pick('warrior', 'melee'),
    ...raid.pick('rogue', 'melee'),
    ...raid.pick('shaman', 'melee'),
    ...raid.pick('paladin', 'melee'),
    ...raid.pick('druid', 'melee'),
  ];
  return [
    card('skull', 'Tanks', [
      { caster: raid.pick('paladin', 'tank')[0], target: 'FR Tank (Frost Phase)', icon: 'skull' },
      { caster: raid.pick('druid', 'tank')[0], target: 'NR Tank (Nature Phase)', icon: 'skull' },
    ]),
    ...rangedPositions(raid).map((group) =>
      card('skull', `Ranged ${group.label}`, pairUp(group.members)),
    ),
    ...['Left', 'Right'].map((label, side) =>
      card('skull', `Melee ${label}`, pairUp(melee.filter((_, i) => i % 2 === side))),
    ),
  ];
}

function lurker(raid: RaidRoster): Card[] {
  const ambushers: Action[] = [];
  const [mage] = raid.pick('mage', 'ranged');
  const [hunter] = raid.pick('hunter', 'ranged');
  const [warlock] = raid.pick('warlock', 'ranged');
  if (mage) ambushers.push({ caster: mage, target: 'Ambusher #1', icon: 'polymorph' });
  if (hunter) ambushers.push({ caster: hunter, target: 'Ambusher #2', icon: 'freezingTrap' });
  if (warlock) ambushers.push({ caster: warlock, target: 'Ambusher #3', icon: 'fear' });
  const [left, middle, right] = rangedPositions(raid);
  return [
    card(
      'skull',
      'Tanks',
      [...raid.pick('druid', 'tank'), ...raid.pick('paladin', 'tank')].map((caster, i) => ({
        caster,
        target: i === 0 ? 'MT' : `OT ${i} (melee adds)`,
        icon: 'skull',
      })),
    ),
    card('polymorph', 'Ambusher Control (small platforms, Submerge)', ambushers),
    card('skull', 'LEFT', pairUp(left.members)),
    card('skull', 'MIDDLE', pairUp(right.members.filter((c) => c.role !== 'heal'))),
    card(
      'skull',
      'RIGHT',
      pairUp([...middle.members, ...right.members.filter((c) => c.role === 'heal')]),
    ),
  ];
}

function leotheras(raid: RaidRoster): Card[] {
  const druid = raid.pick('druid', 'tank')[0];
  const paladin = raid.pick('paladin', 'tank')[0];
  const hunters = raid.pick('hunter', 'ranged');
  const group4 = (raid.groups()[3] ?? []).filter(present);
  const ranged = [
    ...raid.pick('mage', 'ranged'),
    ...raid.pick('warlock', 'ranged'),
    ...raid.pick('shaman', 'ranged'),
    ...raid.pick('druid', 'ranged'),
    ...raid.pick('priest', 'ranged'),
  ].filter((c) => !group4.includes(c));
  return [
    card('skull', 'Tanks', [
      { caster: druid ?? paladin, target: 'Human Phase (MT)', icon: 'skull' },
      { caster: paladin, target: 'Demon Phase (FR Tank)', icon: 'protection' },
    ]),
    card(
      'misdirect',
      'Misdirect (after Whirlwind / phase switch)',
      hunters.map((caster, i) => ({ caster, target: `MD #${i + 1}`, icon: 'misdirect' })),
    ),
    card(
      'skull',
      'Left',
      pairUp([...ranged, ...raid.pick('priest', 'heal'), ...raid.pick('druid', 'heal')]),
    ),
    card('skull', 'Middle', pairUp(group4.filter((c) => c.role !== 'heal'))),
    card(
      'skull',
      'Right',
      pairUp([
        ...hunters.filter((c) => !group4.includes(c)),
        ...raid.pick('shaman', 'heal'),
        ...raid.pick('paladin', 'heal'),
      ]),
    ),
  ];
}

function karathress(raid: RaidRoster): { cards: Card[]; note: string } {
  const [karathressTank, caribdisTank] = raid.pick('druid', 'tank');
  const [paladin] = raid.pick('paladin', 'tank');
  const hunters = raid.pick('hunter', 'ranged');
  const [shaman] = raid.pick('shaman', 'heal');
  const [holyPaladin] = raid.pick('paladin', 'heal');
  const priests = raid.pick('priest', 'heal');
  const target = (
    icon: 'skull' | 'cross' | 'square' | 'moon',
    name: string,
    tank: Character | undefined,
    hunter: Character | undefined,
  ) => {
    const actions: Action[] = [{ caster: tank, target: name, icon }];
    if (hunter)
      actions.push({ caster: hunter, target: nameOf(tank, `${name} Tank`), icon: 'misdirect' });
    return card(icon, name, actions);
  };
  const tidalvess = target('skull', 'Tidalvess', paladin, hunters[0]);
  const sharkkis = target('cross', 'Sharkkis', paladin, hunters[1]);
  const boss = target('square', 'Karathress', karathressTank, hunters[3]);
  const caribdis = target('moon', 'Caribdis', caribdisTank, hunters[2]);

  const line = (c: Card, healers: (Character | undefined)[]) =>
    `{${c.icon}} ${c.title} - ` +
    [...c.actions.map((a) => a.caster), ...healers]
      .map((who) => nameOf(who))
      .filter((name) => name !== '-')
      .join(' + ');
  const note = [
    'Fathom-Lord Karathress',
    '',
    line(tidalvess, [shaman, holyPaladin]),
    line(sharkkis, [shaman, holyPaladin]),
    line(boss, [priests[0]]),
    line(caribdis, [priests[1]]),
  ].join('\n');

  if (shaman)
    caribdis.actions.push({ caster: shaman, target: 'Healing Wave interrupt', icon: 'kick' });
  return { cards: [tidalvess, sharkkis, boss, caribdis], note };
}

function morogrim(raid: RaidRoster): Card[] {
  const priests = raid.pick('priest', 'heal');
  const healers = [
    ...raid.pick('druid', 'heal'),
    ...priests.filter((c) => c.spec === 'Discipline'),
    ...priests.filter((c) => c.spec !== 'Discipline'),
    ...raid.pick('paladin', 'heal'),
    ...raid.pick('shaman', 'heal'),
  ];
  return [
    card('skull', 'Tanks', [
      { caster: raid.pick('druid', 'tank')[0], target: 'MT', icon: 'skull' },
      { caster: raid.pick('paladin', 'tank')[0], target: 'Murloc AoE Tank', icon: 'aoeTaunt' },
    ]),
    card('wateryGrave', 'Watery Grave Healers', [
      { caster: healers[0], target: 'Healer' },
      { caster: healers[1], target: 'Backup' },
    ]),
  ];
}

function vashj(raid: RaidRoster): { cards: Card[]; note: string } {
  const paladin = raid.pick('paladin', 'tank')[0];
  const mainTank = raid.pick('druid', 'tank')[0] ?? paladin;
  const kiter = raid.pick('shaman', 'ranged')[0];
  const shamans = raid.pick('shaman', 'heal');
  const priests = raid.pick('priest', 'heal');
  const paladins = raid.pick('paladin', 'heal');
  const druids = raid.pick('druid', 'heal');
  const raidHealers = [...shamans, ...priests];
  const tankHealers = [...paladins, ...druids];
  const positions = [
    raidHealers[0],
    tankHealers[0],
    raidHealers[1],
    tankHealers[1],
    ...raidHealers.slice(2),
    ...tankHealers.slice(2),
  ]
    .filter(present)
    .slice(0, 4);
  const runners = [
    ...raid.pick('warrior', 'melee'),
    ...raid.pick('rogue', 'melee'),
    ...raid.pick('shaman', 'melee'),
  ];

  const core = card(
    'taintedCore',
    'Phase 2 - Tainted Core Duty',
    [0, 1, 2, 3, 4].map((i) => ({ caster: runners[i], target: `${i + 1}` })),
  );
  const before = [
    card('skull', 'Phase 1 - Boss', [{ caster: mainTank, target: 'MT' }]),
    card('skull', 'Phase 2 - Adds', [
      { caster: mainTank, target: 'Naga (Behind the boss)' },
      { caster: paladin, target: 'Naga (Entrance)' },
      ...(kiter ? [{ caster: kiter, target: 'Coilfang Strider (kite)' }] : []),
    ]),
  ];
  const after = [
    card(
      'healingTouch',
      'Phase 2 - Healer Position',
      positions.map((caster, i) => ({ caster, target: `${i + 1}` })),
    ),
    card('staticCharge', 'Static Charge Healer', [
      {
        caster: [...druids, ...priests, ...paladins, ...shamans][0],
        target: 'Static Charge',
        icon: 'staticCharge',
      },
    ]),
  ];
  const note =
    spacedNote('Lady Vashj', [...before, ...after, core]) +
    '\n' +
    core.actions
      .filter((a) => a.caster)
      .map(
        (a) => `{p:${nameOf(a.caster)}}\nTAINTED CORE DUTY: ${nameOf(a.target).toUpperCase()}{/p}`,
      )
      .join('');
  return { cards: [...before, core, ...after], note };
}

export function sscPane(raid: RaidRoster): Pane {
  const hydrossCards = hydross(raid);
  const lurkerCards = lurker(raid);
  const leotherasCards = leotheras(raid);
  const karathressPlan = karathress(raid);
  const morogrimCards = morogrim(raid);
  const vashjPlan = vashj(raid);
  const bosses = {
    hydross: {
      key: 'hydross',
      icon: 'hydross',
      title: 'Hydross the Unstable',
      cards: hydrossCards,
      note: positionNote('Hydross the Unstable', hydrossCards, 1),
      plan: 'hydross',
    },
    lurker: {
      key: 'lurker',
      icon: 'lurkerBelow',
      title: 'The Lurker Below',
      cards: lurkerCards,
      note: positionNote('The Lurker Below', lurkerCards, 2),
      plan: 'lurker',
    },
    leotheras: {
      key: 'leotheras',
      icon: 'leotheras',
      title: 'Leotheras the Blind',
      cards: leotherasCards,
      note: positionNote('Leotheras the Blind', leotherasCards, 2),
      plan: 'leotheras',
    },
    karathress: {
      key: 'karathress',
      icon: 'karathress',
      title: 'Fathom-Lord Karathress',
      ...karathressPlan,
    },
    morogrim: {
      key: 'morogrim',
      icon: 'morogrim',
      title: 'Morogrim Tidewalker',
      cards: morogrimCards,
      note: spacedNote('Morogrim Tidewalker', morogrimCards),
    },
    vashj: {
      key: 'vashj',
      icon: 'ladyVashj',
      title: 'Lady Vashj',
      ...vashjPlan,
      plan: 'vashj',
    },
  } satisfies Record<string, Boss>;

  return {
    bosses: Object.values(bosses),
    exports: [
      noteBundle([
        ['tank/heal', tankHealerNote(raid)],
        ['lurker', bosses.lurker.note],
        ['hydros', bosses.hydross.note],
        ['leotheras', bosses.leotheras.note],
        ['karathress', bosses.karathress.note],
        ['morogrim', bosses.morogrim.note],
        ['lady vashj', bosses.vashj.note],
      ]),
    ],
  };
}
