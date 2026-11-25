import { Character } from '../guild.models';
import {
  Boss,
  Card,
  IconName,
  Pane,
  RaidRoster,
  campNote,
  card,
  isSingleTargetHealer,
  nameOf,
  noteBundle,
  rangedCamps,
} from './assignment.models';

type Maybe = Character | undefined;

function misdirects(
  hunters: Character[],
  targets: Maybe[],
  title = 'Misdirect Queue',
  mobs: string[] = [],
): Card {
  const available = targets
    .map((target, i) => ({ target, mob: mobs[i] }))
    .filter((entry): entry is { target: Character; mob: string } => !!entry.target);
  return card(
    'misdirect',
    title,
    hunters.map((caster, i) => {
      const entry = available[i % available.length];
      const target = entry?.target ?? 'Main Tank';
      return {
        caster,
        target,
        icon: 'misdirect',
        noteTarget: entry?.mob ? `${nameOf(target)} (target: ${entry.mob})` : undefined,
      };
    }),
  );
}

export function blackTemplePane(raid: RaidRoster): Pane {
  const warriors = raid.pick('warrior', 'tank');
  const druids = raid.pick('druid', 'tank');
  const paladins = raid.pick('paladin', 'tank');
  const tanks = [...warriors, ...druids, ...paladins];
  const ferals = raid.pick('druid', 'tank', 'Feral');
  const protectionWarriors = raid.pick('warrior', 'tank', 'Protection');
  const paladin = raid.protectionPaladin();
  const mainTank = paladin ?? tanks[0];
  const otherTanks = tanks.filter((c) => c !== mainTank);
  const healers = raid.withRole('heal');
  const healersByFocus = (list: Character[]) => [
    ...list.filter(isSingleTargetHealer),
    ...list.filter((c) => !isSingleTargetHealer(c)),
  ];
  const hunters = raid.pick('hunter', 'ranged');
  const mages = raid.pick('mage', 'ranged');
  const rogues = raid.pick('rogue', 'melee');
  const camps = rangedCamps(raid, false);

  const boss = (
    key: string,
    icon: IconName,
    title: string,
    plan: string | undefined,
    cards: Card[],
  ): Boss & { note: string } => ({ key, icon, title, plan, cards, note: campNote(title, cards) });

  // Shade of Akama
  const doorTanks = [...paladins, ...protectionWarriors];
  const leftDoor = doorTanks[0] ?? tanks[0];
  const rightDoor =
    doorTanks.find((c) => c !== leftDoor) ??
    ferals.find((c) => c !== leftDoor) ??
    tanks.find((c) => c !== leftDoor);
  const seedTank = tanks.find((c) => c !== leftDoor && c !== rightDoor);
  const seedHealer = healers.slice(4).find(isSingleTargetHealer) ?? healers[4];

  // Gurtogg Bloodboil
  const woundTanks = [...(paladin ? [paladin] : []), ...tanks.filter((c) => c !== paladin)].slice(
    0,
    3,
  );
  const bossHealers = healersByFocus(healers).slice(0, 2);

  // Reliquary of Souls
  const secondTank = otherTanks[0];
  const interrupts = card(
    'kick',
    'P2 Spirit Shock / Deaden Interrupts',
    [...rogues, ...raid.pick('warrior', 'melee')].map((caster, i) => ({
      caster,
      target: `Interrupt #${i + 1}`,
    })),
  );
  interrupts.export = {
    label: 'Kick export',
    text: interrupts.actions.map((a, i) => `${i + 1}:${nameOf(a.caster)}`).join('-'),
  };

  // Illidari Council
  const councilTank = ferals[0] ?? mainTank;
  const verasTank = paladin ?? tanks.find((c) => c !== councilTank);
  const malandeTank =
    protectionWarriors[0] ?? ferals[1] ?? tanks.find((c) => c !== councilTank && c !== verasTank);
  const mageTank = mages.find((c) => c.spec === 'Frost') ?? mages[0];
  const councilQueue = healersByFocus(healers);
  const malandeHealer = raid.pick('shaman', 'heal', 'Restoration')[0] ?? councilQueue[0];
  const [gathiosHealer, sharedHealer, zerevorHealer] = councilQueue.filter(
    (c) => c !== malandeHealer,
  );

  // Illidan Stormrage
  const flameTanks = otherTanks.slice(0, 2);
  const hotHealers = raid.pick('druid', 'heal');
  const flameHealers = healersByFocus(healers.filter((c) => !hotHealers.includes(c)));

  const door = (icon: 'skull' | 'cross', title: string, tank: Maybe, first: Maybe, backup: Maybe) =>
    card(icon, title, [
      { caster: tank, target: 'Door Tank', icon },
      { caster: first, target: nameOf(tank), icon: 'holyLight' },
      { caster: backup, target: `Backup for ${nameOf(tank)}`, icon: 'holyLight' },
    ]);

  const bosses = [
    boss('najentus', 'najentus', "High Warlord Naj'entus", 'high-warlord-najentus', [
      card('skull', 'Main Tank', [
        { caster: mainTank, target: "High Warlord Naj'entus", icon: 'skull' },
      ]),
      misdirects(hunters, [mainTank]),
      ...camps,
    ]),
    boss('supremus', 'supremus', 'Supremus', 'supremus', [
      card('skull', 'Phase 1 Tanks', [
        { caster: mainTank, target: 'Main Tank', icon: 'skull' },
        ...[0, 1].map((i) => ({
          caster: otherTanks[i],
          target: `Hateful Strike Soaker #${i + 1}`,
          icon: 'protection' as const,
        })),
      ]),
      misdirects(hunters, [mainTank, ...otherTanks.slice(0, 2)]),
      ...camps,
    ]),
    boss('akama', 'shadeOfAkama', 'Shade of Akama', 'shade-of-akama', [
      door('skull', 'Left Door', leftDoor, healers[0], healers[2]),
      door('cross', 'Right Door', rightDoor, healers[1], healers[3]),
      card('square', 'Seed of Corruption Mob', [
        { caster: seedTank, target: 'Seed of Corruption mob', icon: 'square' },
        { caster: seedHealer, target: nameOf(seedTank), icon: 'holyLight' },
      ]),
    ]),
    boss('teron', 'teronGorefiend', 'Teron Gorefiend', 'teron-gorefiend', [
      card('skull', 'Main Tank', [{ caster: mainTank, target: 'Teron Gorefiend', icon: 'skull' }]),
      misdirects(hunters, [mainTank]),
    ]),
    boss('bloodboil', 'gurtoggBloodboil', 'Gurtogg Bloodboil', 'gurtogg-bloodboil', [
      card(
        'skull',
        'Acidic Wound Tank Rotation',
        woundTanks.map((caster, i) => ({ caster, target: `Tank #${i + 1} - swap at 5 stacks` })),
      ),
      card(
        'holyLight',
        'Boss Target Healers',
        bossHealers.map((caster) => ({ caster, target: 'Heal boss target' })),
      ),
      card(
        'healingWave',
        'Raid Healers',
        healers
          .filter((c) => !bossHealers.includes(c))
          .map((caster) => ({ caster, target: 'Heal raid' })),
      ),
      misdirects(hunters, [woundTanks[0]]),
    ]),
    boss('reliquary', 'reliquaryOfSouls', 'Reliquary of Souls', 'reliquary-of-souls', [
      card('protection', 'Tanks', [
        { caster: mainTank, target: 'Phase 1 - Full Mitigation Gear' },
        { caster: secondTank, target: 'Phase 2 / Phase 3 Tank' },
      ]),
      interrupts,
      card(
        'dispel',
        'P2 Rune Shield Spellsteal',
        mages.map((caster, i) => ({ caster, target: `Spellsteal #${i + 1}` })),
      ),
      misdirects(hunters, [secondTank], 'P2 / P3 Misdirect Rotation'),
    ]),
    boss('shahraz', 'motherShahraz', 'Mother Shahraz', undefined, [
      card(
        'skull',
        'Saber Lash Tanks',
        [0, 1, 2].map((i) => ({ caster: tanks[i], target: `Tank #${i + 1}` })),
      ),
      card('star', 'Deployables', [
        { caster: 'Assigned raiders', target: 'Thornling Seeds' },
        { caster: 'Assigned raiders', target: 'Gnomish Flame Turret' },
      ]),
      misdirects(hunters, [tanks[0]]),
    ]),
    boss('council', 'illidariCouncil', 'Illidari Council', 'illidari-council', [
      card('skull', 'Boss Tanks', [
        { caster: councilTank, target: 'Gathios - Main Tank', icon: 'skull' },
        { caster: verasTank, target: 'Veras - Off Tank', icon: 'cross' },
        { caster: malandeTank, target: 'Malande - Off Tank', icon: 'square' },
        { caster: mageTank, target: 'Zerevor - Mage Kiter / Tank (Spellsteal)', icon: 'moon' },
      ]),
      card('holyLight', 'Tank Healers (raid flex when stable)', [
        { caster: gathiosHealer, target: `${nameOf(councilTank)} - Gathios`, icon: 'skull' },
        {
          caster: sharedHealer,
          target: `${nameOf(councilTank)} + ${nameOf(verasTank)}`,
          icon: 'cross',
        },
        { caster: malandeHealer, target: `${nameOf(malandeTank)} - Malande`, icon: 'square' },
        { caster: zerevorHealer, target: `${nameOf(mageTank)} - Zerevor`, icon: 'moon' },
      ]),
      card('kick', 'Malande Interrupts', [
        { caster: rogues[0] ?? raid.withRole('melee')[0], target: 'Kick / Pummel' },
        { caster: mages.find((c) => c !== mageTank), target: 'Counterspell' },
        {
          caster: raid.withClass('shaman').find((c) => c.spec === 'Restoration'),
          target: 'Earth Shock',
        },
      ]),
      misdirects(hunters, [councilTank, verasTank, malandeTank, mageTank], 'Misdirect Queue', [
        'Gathios',
        'Veras',
        'Malande',
        'Zerevor',
      ]),
    ]),
    boss('illidan', 'leotheras', 'Illidan Stormrage', 'illidan-stormrage', [
      card('skull', 'P1 / P3 / P4 Main Tank', [
        { caster: mainTank, target: 'Illidan (block every Shear)', icon: 'skull' },
      ]),
      card(
        'protection',
        'P2 Flames of Azzinoth',
        [0, 1].map((i) => ({
          caster: flameTanks[i],
          target: `Flame Tank #${i + 1} - Fire Resistance`,
        })),
      ),
      card(
        'holyLight',
        'P2 Flame Tank Healers',
        [0, 1].map((i) => ({
          caster: flameHealers[i],
          target: flameTanks[i] ?? `Flame Tank #${i + 1}`,
        })),
      ),
      card(
        'holyLight',
        'P2 Flame Tank HoTs',
        hotHealers.map((caster) => ({
          caster,
          target: `Keep HoTs on ${nameOf(flameTanks[0])} + ${nameOf(flameTanks[1])}`,
        })),
      ),
      misdirects(hunters, [flameTanks[0]], 'P2 Flame #1 Misdirect Queue'),
    ]),
  ];

  return {
    bosses,
    exports: [noteBundle(bosses.map((b) => [b.title.toLowerCase(), b.note]))],
  };
}
