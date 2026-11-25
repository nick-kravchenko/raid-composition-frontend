import {
  Action,
  Card,
  IconName,
  MARKS,
  Pane,
  RaidRoster,
  Who,
  card,
  nameOf,
} from './assignment.models';

const CLICKERS = 4;
/** Magtheridon's channelers, in the order their cubes are announced. */
const CHANNELERS: IconName[] = ['skull', 'diamond', 'cross', 'triangle', 'moon'];

const title = (text: string) => text[0].toUpperCase() + text.slice(1);
const names = (c: Card) => c.actions.map((action) => nameOf(action.caster));

function maulgar(raid: RaidRoster): Card[] {
  const paladins = raid.pick('paladin', 'tank');
  const tanks = [...raid.pick('druid', 'tank'), ...raid.pick('warrior', 'tank'), ...paladins];
  const bossTank = tanks[0];
  const crossTank = paladins[0] ?? tanks[1];
  const hunter = raid.pick('hunter', 'ranged')[0];
  const single = (icon: IconName, caster: Who) =>
    card(icon, `${title(icon)} Assignments`, [{ caster, target: `${title(icon)} Tank`, icon }]);
  return [
    card('skull', 'Skull Assignments', [
      { caster: bossTank, target: 'Boss Tank', icon: 'skull' },
      ...(hunter ? [{ caster: hunter, target: nameOf(bossTank), icon: 'misdirect' as const }] : []),
    ]),
    single('cross', crossTank),
    single('square', crossTank),
    single('moon', raid.pick('druid', 'ranged')[0]),
    single('triangle', raid.pick('mage', 'ranged')[0]),
  ];
}

function gruul(raid: RaidRoster): Card[] {
  const main = [...raid.pick('paladin', 'tank'), ...raid.pick('warrior', 'tank')][0];
  const druid = raid.pick('druid', 'tank')[0];
  const hunters = raid.pick('hunter', 'ranged');
  return [
    card(
      'misdirect',
      'Misdirect',
      hunters.map((caster, i) => ({
        caster,
        target: i < Math.ceil(hunters.length / 2) ? (main ?? 'Main Tank') : (druid ?? 'Druid Tank'),
      })),
    ),
  ];
}

function magtheridon(raid: RaidRoster): { tanks: Card[]; kicks: Card[]; clicks: Card[] } {
  const tanks = [
    ...raid.pick('warrior', 'tank'),
    ...raid.pick('druid', 'tank'),
    ...raid.pick('paladin', 'tank'),
  ];
  const hunters = raid.pick('hunter', 'ranged');
  const skull = tanks.shift();
  const diamond = tanks.length > 2 ? tanks.shift() : skull;
  const cross = tanks.shift();
  const triangle = tanks.shift();
  const tankOf: Partial<Record<IconName, Who>> = {
    skull,
    diamond,
    cross,
    triangle,
    moon: triangle,
  };
  const misdirectOf: Partial<Record<IconName, Who>> = {
    diamond: hunters[0],
    cross: hunters[1],
    triangle: hunters[2],
  };
  const kickers = [
    ...raid.pick('shaman', 'heal'),
    ...raid.pick('shaman', 'melee'),
    ...raid.pick('shaman', 'ranged'),
    ...raid.pick('warrior', 'melee'),
    ...raid.pick('rogue', 'melee'),
    ...raid.pick('mage', 'ranged'),
  ];
  const groups = raid.groups();

  return {
    tanks: CHANNELERS.map((mark) => {
      const label = `${title(mark)} Tank`;
      const actions: Action[] = [{ caster: tankOf[mark], target: label, icon: mark }];
      if (misdirectOf[mark])
        actions.push({
          caster: misdirectOf[mark],
          target: nameOf(tankOf[mark], label),
          icon: 'misdirect',
        });
      return card(mark, label, actions);
    }),
    kicks: CHANNELERS.map((mark, i) =>
      card(
        'kick',
        `${title(mark)} Kicks`,
        kickers
          .filter((_, kicker) => kicker % CHANNELERS.length === i)
          .map((caster) => ({ caster, target: `${title(mark)} Kick`, icon: 'kick' })),
      ),
    ),
    // The last group takes the first channeler, each group clicking from its end.
    clicks: CHANNELERS.map((mark, i) => {
      const group = [...(groups[CHANNELERS.length - 1 - i] ?? [])].reverse();
      return card(
        mark,
        `${title(mark)} Clicks`,
        Array.from({ length: CLICKERS }, (_, click) => ({
          caster: group[click],
          target: `Click ${click + 1}`,
        })),
      );
    }),
  };
}

export function t4Pane(raid: RaidRoster): Pane {
  const maulgarCards = maulgar(raid);
  const gruulCards = gruul(raid);
  const { tanks, kicks, clicks } = magtheridon(raid);

  const trashTanks = [
    ...raid.pick('warrior', 'tank'),
    ...raid.pick('paladin', 'tank'),
    ...raid.pick('druid', 'tank'),
  ].slice(0, MARKS.length);
  const leader = raid.members.find((c) => raid.viewerId && c.user_id === raid.viewerId);
  const clickLines = clicks
    .map(
      (c, i) =>
        `{${CHANNELERS[i]}} ` +
        names(c)
          .map((name, n) => `| #${n + 1} ${name} `)
          .join(''),
    )
    .join('\n');
  const note =
    'Trash Assignments\n' +
    trashTanks.map((tank, i) => `{${MARKS[i]}} on ${tank.name}\n`).join('') +
    '\nHigh King Maulgar Assignments' +
    maulgarCards
      .flatMap((c) => c.actions)
      .map((a) => (a.icon === 'misdirect' ? '' : `\n{${a.icon}} `) + ` -> ${nameOf(a.caster)}`)
      .join('') +
    '\n\nGruul the Dragon Killer Assignments\n' +
    gruulCards
      .flatMap((c) => c.actions)
      .map((a) => `{spell:34477} ${nameOf(a.caster)} -> ${nameOf(a.target)}\n`)
      .join('') +
    '\nMagtheridon Trash Assignments\n' +
    tanks
      .map(
        (c, i) =>
          `{${CHANNELERS[i]}} ` +
          names(c)
            .map((n) => `${n} `)
            .join(''),
      )
      .join('\n') +
    '\n\nMagtheridon Click Assignments\n' +
    (leader ? `{p:${leader.name}}${clickLines}{/p}` : clickLines) +
    clicks
      .flatMap((c, i) =>
        names(c).map(
          (n, click) => `{p:${n}}\nYOU ARE #${click + 1} CLICKER AT {${CHANNELERS[i]}} {/p}`,
        ),
      )
      .join('') +
    '\n\nMagtheridon Kick Assignments\n' +
    kicks
      .map(
        (c, i) =>
          `{${CHANNELERS[i]}} ` +
          names(c)
            .map((n) => `${n} `)
            .join(''),
      )
      .join('\n') +
    '\n';
  const cubes = Array.from(
    { length: CLICKERS },
    (_, click) => `${click + 1}-` + clicks.map((c) => names(c)[click]).join(','),
  ).join(',');

  return {
    exports: [
      { label: 'MRT note', text: note },
      { label: 'Cube assignments', text: cubes },
    ],
    bosses: [
      { key: 'maulgar', icon: 'skull', title: 'High King Maulgar', cards: maulgarCards },
      { key: 'gruul', icon: 'skull', title: 'Gruul the Dragon Killer', cards: gruulCards },
      {
        key: 'magtheridon',
        icon: 'magtheridon',
        title: 'Magtheridon',
        cards: [...tanks, ...kicks, ...clicks],
      },
    ],
  };
}
