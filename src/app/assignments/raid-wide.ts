import { GameVersion } from '../guild.models';
import { Boss, Card, MARKS, Pane, RaidRoster, card, perGroup } from './assignment.models';

const title = (text: string) => text[0].toUpperCase() + text.slice(1);

export function raidWidePane(raid: RaidRoster, game: GameVersion): Pane {
  const groupCount = raid.groups().length;
  const burningCrusade = game === 'classicann';
  const ferals = raid.pick('druid', 'tank', 'Feral');
  const paladinTank = raid.protectionPaladin();
  const healers = raid.tankHealers();
  const shaman = burningCrusade ? raid.withClass('shaman')[0] : undefined;
  const priests = raid.pick('priest', 'heal');
  const allPriests = raid.withClass('priest');
  const holyPaladins = raid.pick('paladin', 'heal');
  const tanks = raid.withRole('tank');
  const skullTank = raid.pick('warrior', 'tank', 'Protection')[0] ?? paladinTank ?? ferals[0];
  const crossTank = tanks.find((tank) => tank !== skullTank);
  const warlocks = raid.pick('warlock', 'ranged');
  const warlocksFromEnd = [...warlocks].reverse();
  const soulstoned = [...holyPaladins, ...priests, ...raid.pick('druid', 'heal')];
  const decursers = raid.members.filter(
    (c) =>
      c.class === 'mage' || (c.class === 'druid' && (c.role === 'ranged' || c.role === 'heal')),
  );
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
          burningCrusade
            ? perGroup(
                [...raid.pick('druid', 'heal'), ...raid.pick('druid', 'ranged')],
                groupCount,
                'motw',
              )
            : raid
                .withClass('druid')
                .slice(-1)
                .map((caster) => ({
                  caster,
                  target: 'Entire raid',
                  icon: 'motw',
                })),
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
          burningCrusade ? 'Buffs' : 'Arcane Brilliance',
          burningCrusade
            ? perGroup(raid.pick('mage', 'ranged'), groupCount, 'intellect')
            : raid
                .withClass('mage')
                .slice(-1)
                .map((caster) => ({
                  caster,
                  target: 'Entire raid',
                  icon: 'intellect',
                })),
        ),
      ]),
      boss('decurse', 'decurse', 'Decurse', [
        card('decurse', 'Decurse', perGroup(decursers, groupCount, 'decurse')),
      ]),
      ...(holyPaladins.length
        ? [
            boss('paladins', 'paladin', 'Paladins', [
              card(
                'holyLight',
                'Heal',
                holyPaladins.map((caster, i) => ({
                  caster,
                  target: tanks[i % tanks.length] ?? '-',
                  icon: 'holyLight',
                })),
              ),
            ]),
          ]
        : []),
      boss(
        'priests',
        'priest',
        'Priests',
        burningCrusade
          ? priests.length
            ? [
                card(
                  'wordOfFortitude',
                  'Buffs | Dispels',
                  perGroup(priests, groupCount, 'wordOfFortitude'),
                ),
              ]
            : []
          : (
              [
                ['Fortitude', 'wordOfFortitude'],
                ['Spirit', 'divineSpirit'],
                ['Shadow Protection', 'shadowProtection'],
              ] as const
            ).map(([buff, icon], i) =>
              card(
                icon,
                buff,
                allPriests.length
                  ? [
                      {
                        caster: allPriests[i % allPriests.length],
                        target: 'Entire raid',
                        icon,
                      },
                    ]
                  : [],
              ),
            ),
      ),
      ...(!burningCrusade && priests.length >= 2
        ? [
            boss('dispels', 'dispel', 'Dispels', [
              card('dispel', 'Dispel', perGroup(priests, groupCount, 'dispel')),
            ]),
          ]
        : []),
      boss('tanks', 'protection', 'Tanks/Heals', [
        card('protection', 'Target to tank (2 mobs)', [
          { caster: burningCrusade ? ferals[0] : skullTank, target: 'Skull', icon: 'skull' },
          { caster: burningCrusade ? paladinTank : crossTank, target: 'Cross', icon: 'cross' },
        ]),
        ...(burningCrusade
          ? [
              card('protection', 'Target to tank (many mobs)', [
                { caster: ferals[0], target: 'Skull', icon: 'skull' },
                { caster: paladinTank, target: 'Cross +', icon: 'cross' },
                { caster: ferals[1], target: 'Square', icon: 'square' },
              ]),
            ]
          : []),
        card(
          'holyLight',
          'Target to heal (2 mobs)',
          tanks.length
            ? raid.withRole('heal').map((caster, i) => ({
                caster,
                target: tanks[i % tanks.length],
                icon: 'holyLight',
              }))
            : [],
        ),
        ...(burningCrusade
          ? [
              card('holyLight', 'Target to heal (many mobs)', [
                { caster: healers[0], target: ferals[0] ?? 'Skull tank', icon: 'holyLight' },
                { caster: healers[1], target: ferals[1] ?? 'Cross tank', icon: 'holyLight' },
                ...healers.slice(2).map((caster) => ({
                  caster,
                  target: paladinTank ?? 'Square tank',
                  icon: 'holyLight' as const,
                })),
              ]),
            ]
          : []),
      ]),
      boss('warlocks', 'warlock', 'Warlocks', [
        card(
          'warlock',
          'Curse',
          burningCrusade
            ? [
                {
                  caster: warlocks.find((c) => c.spec === 'Affliction'),
                  target: 'CoE',
                  icon: 'coe',
                },
                {
                  caster: warlocksFromEnd.find((c) => c.spec === 'Destruction'),
                  target: 'CoR',
                  icon: 'cor',
                },
              ]
            : [
                { caster: warlocks[0], target: 'CoR', icon: 'cor' },
                { caster: warlocks[1], target: 'CoE', icon: 'coe' },
              ],
        ),
        ...(burningCrusade
          ? [
              card(
                'soulStone',
                'Soulstone',
                soulstoned.map((target, i) => ({
                  caster: warlocksFromEnd[i],
                  target,
                  icon: 'soulStone',
                })),
              ),
            ]
          : []),
      ]),
    ],
  };
}
