import { Character } from '../guild.models';
import {
  Boss,
  Card,
  IconName,
  Pane,
  RaidRoster,
  campNote,
  card,
  isAreaHealer,
  isSingleTargetHealer,
  nameOf,
  noteBundle,
  pairUp,
  rangedCamps,
} from './assignment.models';

function misdirects(hunters: Character[], target: Character | undefined): Card {
  return card(
    'misdirect',
    'Misdirect Queue',
    hunters.map((caster) => ({ caster, target: target ?? 'Main Tank', icon: 'misdirect' })),
  );
}

export function hyjalPane(raid: RaidRoster): Pane {
  const tanks = [
    ...raid.pick('warrior', 'tank'),
    ...raid.pick('druid', 'tank'),
    ...raid.pick('paladin', 'tank'),
  ];
  const warriorTank = tanks.find((c) => c.class === 'warrior');
  const paladin = raid.protectionPaladin();
  const mainTank = paladin ?? warriorTank ?? tanks.find((c) => c.class !== 'paladin') ?? tanks[0];
  const healers = raid.withRole('heal');
  const hunters = raid.pick('hunter', 'ranged');
  const camps = rangedCamps(raid, true);

  const addTank = paladin ?? tanks.find((c) => c !== mainTank);
  const bossTank = tanks.find((c) => c !== addTank) ?? mainTank;
  const hotHealers = raid.pick('druid', 'heal');
  const meleeHealer =
    healers.find((c) => isAreaHealer(c) && c.class === 'priest') ??
    healers.find(isAreaHealer) ??
    healers.find((c) => !hotHealers.includes(c));
  const melee = raid.members.filter((c) => c.role === 'melee' || c.role === 'tank');

  const boss = (
    key: string,
    icon: IconName,
    title: string,
    cards: Card[],
  ): Boss & { note: string } => ({
    key,
    icon,
    title,
    cards,
    note: campNote(title, cards),
  });

  const bosses = [
    boss('winterchill', 'rageWinterchill', 'Rage Winterchill', [
      card('skull', 'Main Tank', [{ caster: mainTank, target: 'Rage Winterchill', icon: 'skull' }]),
      misdirects(hunters, mainTank),
      card('holyLight', 'Icebolt Healer', [
        {
          caster: healers.find(isSingleTargetHealer) ?? healers[0],
          target: 'Heal every Icebolt target',
        },
      ]),
      card(
        'dispel',
        'Frost Nova Dispel',
        [...raid.pick('priest', 'heal'), ...raid.pick('paladin', 'heal')].map((caster) => ({
          caster,
          target: 'Dispel Frost Nova immediately',
        })),
      ),
      ...camps,
    ]),
    boss('anetheron', 'anetheron', 'Anetheron', [
      card('skull', 'Tanks', [
        { caster: bossTank, target: 'Anetheron', icon: 'skull' },
        { caster: addTank, target: 'Infernals Tank (25+ yd from boss)', icon: 'cross' },
      ]),
      card(
        'holyLight',
        'Infernal Tank Healers',
        healers.slice(-2).map((caster) => ({ caster, target: nameOf(addTank) })),
      ),
      misdirects(hunters, bossTank),
      ...camps,
    ]),
    boss('kazrogal', 'kazrogal', "Kaz'rogal", [
      card('skull', 'Main Tank', [{ caster: mainTank, target: "Kaz'rogal", icon: 'skull' }]),
      card(
        'protection',
        'Cleave Soakers',
        tanks
          .filter((c) => c !== mainTank)
          .map((caster, i) => ({ caster, target: `OT Cleave Soaker #${i + 1}` })),
      ),
      misdirects(hunters, mainTank),
    ]),
    boss('azgalor', 'azgalor', 'Azgalor', [
      card('skull', 'Tanks', [
        { caster: bossTank, target: 'Azgalor', icon: 'skull' },
        { caster: addTank, target: 'Lesser Doomguards in Doom zone', icon: 'cross' },
      ]),
      misdirects(hunters, bossTank),
      card('healingWave', 'Melee Healer', [{ caster: meleeHealer, target: 'Heal melee' }]),
      card(
        'holyLight',
        'Main Tank HoTs',
        hotHealers.map((caster) => ({ caster, target: `Keep HoTs on ${nameOf(bossTank)}` })),
      ),
      card(
        'holyLight',
        'Doomguard Tank Healers',
        healers
          .filter((c) => c !== meleeHealer && !hotHealers.includes(c))
          .slice(-2)
          .map((caster) => ({ caster, target: nameOf(addTank) })),
      ),
      card(
        'soulStone',
        'Doom Soulstone Sequence',
        raid.pick('warlock', 'ranged').map((caster, i) => ({
          caster,
          target: `Soulstone #${i + 1} - Doom target`,
        })),
      ),
    ]),
    boss('archimonde', 'archimonde', 'Archimonde', [
      card('skull', 'Main Tank', [
        { caster: mainTank, target: 'Archimonde (never leave melee)', icon: 'skull' },
      ]),
      card(
        'fearWard',
        'Fear Ward Sequence',
        raid.withClass('priest').map((caster, i) => ({
          caster,
          target: `Fear Ward #${i + 1} -> ${nameOf(mainTank)}`,
        })),
      ),
      misdirects(hunters, mainTank),
      ...camps,
      card('hunter', 'Melee Camp', pairUp(melee)),
    ]),
  ];

  return {
    bosses,
    exports: [noteBundle(bosses.map((b) => [b.title.toLowerCase(), b.note]))],
  };
}
