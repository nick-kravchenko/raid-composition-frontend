import { GameVersion } from '../guild.models';
import { Boss, Card, MARKS, Pane, RaidRoster, card, perGroup } from './assignment.models';

const title = (text: string) => text[0].toUpperCase() + text.slice(1);

export function raidWidePane(raid: RaidRoster, game: GameVersion): Pane {
  const groupCount = raid.groups().length;
  const ferals = raid.pick('druid', 'tank', 'Feral');
  const paladinTank = raid.protectionPaladin();
  const healers = raid.tankHealers();
  // Bloodlust and Misdirection arrived with The Burning Crusade.
  const burningCrusade = game === 'classicann';
  const shaman = burningCrusade ? raid.withClass('shaman')[0] : undefined;
  const priests = raid.pick('priest', 'heal');
  const holyPaladins = raid.pick('paladin', 'heal');
  const tanks = [...raid.pick('warrior', 'tank'), ...raid.pick('druid', 'tank')];
  const warlocks = raid.pick('warlock', 'ranged');
  const warlocksFromEnd = [...warlocks].reverse();
  const soulstoned = [...holyPaladins, ...priests, ...raid.pick('druid', 'heal')];

  const boss = (key: string, icon: Boss['icon'], text: string, cards: Card[]): Boss => ({
    key,
    icon,
    title: text,
    cards,
  });

  return {
    exports: [],
    bosses: [
      ...(shaman
        ? [
            boss('shamans', 'shaman', 'Shamans', [
              card('shaman', 'Bloodlust', [
                { caster: shaman, target: 'Bloodlust', icon: 'shaman' },
              ]),
            ]),
          ]
        : []),
      boss('druids', 'druid', 'Druids', [
        card(
          'motw',
          'MotW',
          perGroup(
            [...raid.pick('druid', 'heal'), ...raid.pick('druid', 'ranged')],
            groupCount,
            'motw',
          ),
        ),
      ]),
      ...(burningCrusade
        ? [
            boss('hunters', 'hunter', 'Hunters', [
              card(
                'misdirect',
                'Misdirect',
                raid
                  .pick('hunter', 'ranged')
                  .slice(0, MARKS.length)
                  .map((caster, i) => ({ caster, target: title(MARKS[i]), icon: MARKS[i] })),
              ),
            ]),
          ]
        : []),
      boss('mages', 'mage', 'Mages', [
        card(
          'intellect',
          'Buffs | Decurse',
          perGroup(raid.pick('mage', 'ranged'), groupCount, 'intellect'),
        ),
      ]),
      boss('paladins', 'paladin', 'Paladins', [
        card(
          'holyLight',
          'Heal',
          holyPaladins.map((caster, i) => ({ caster, target: tanks[i] ?? '-', icon: 'holyLight' })),
        ),
      ]),
      boss(
        'priests',
        'priest',
        'Priests',
        priests.length > 0
          ? [
              card(
                'wordOfFortitude',
                'Buffs | Dispels',
                perGroup(priests, groupCount, 'wordOfFortitude'),
              ),
            ]
          : [],
      ),
      boss('tanks', 'protection', 'Tanks/Heals', [
        card('protection', 'Target to tank (2 mobs)', [
          { caster: ferals[0], target: 'Skull', icon: 'skull' },
          { caster: paladinTank, target: 'Cross', icon: 'cross' },
        ]),
        card('protection', 'Target to tank (many mobs)', [
          { caster: ferals[0], target: 'Skull', icon: 'skull' },
          { caster: paladinTank, target: 'Cross +', icon: 'cross' },
          { caster: ferals[1], target: 'Square', icon: 'square' },
        ]),
        card('holyLight', 'Target to heal (2 mobs)', [
          { caster: healers[0], target: ferals[0] ?? 'Skull tank', icon: 'holyLight' },
          { caster: healers[2], target: ferals[0] ?? 'Skull tank', icon: 'holyLight' },
          { caster: healers[1], target: paladinTank ?? 'Cross tank', icon: 'holyLight' },
          { caster: healers[3], target: paladinTank ?? 'Cross tank', icon: 'holyLight' },
        ]),
        card('holyLight', 'Target to heal (many mobs)', [
          { caster: healers[0], target: ferals[0] ?? 'Skull tank', icon: 'holyLight' },
          { caster: healers[1], target: ferals[1] ?? 'Cross tank', icon: 'holyLight' },
          ...healers.slice(2).map((caster) => ({
            caster,
            target: paladinTank ?? 'Square tank',
            icon: 'holyLight' as const,
          })),
        ]),
      ]),
      boss('warlocks', 'warlock', 'Warlocks', [
        card('warlock', 'Curse', [
          { caster: warlocks.find((c) => c.spec === 'Affliction'), target: 'CoE', icon: 'coe' },
          {
            caster: warlocksFromEnd.find((c) => c.spec === 'Destruction'),
            target: 'CoR',
            icon: 'cor',
          },
        ]),
        card(
          'soulStone',
          'Soulstone',
          soulstoned.map((target, i) => ({
            caster: warlocksFromEnd[i],
            target,
            icon: 'soulStone',
          })),
        ),
      ]),
    ],
  };
}
