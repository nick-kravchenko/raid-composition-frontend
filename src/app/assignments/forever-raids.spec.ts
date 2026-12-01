import { Character, CharacterRole } from '../guild.models';
import { ICONS, RaidRoster, nameOf } from './assignment.models';
import { barrowDeepsPane, hyjalSummitPane } from './forever-raids';
import { PANES } from './panes';

function member(name: string, className: string, role: CharacterRole): Character {
  return { id: name, name, class: className, role } as Character;
}

const roster = new RaidRoster([
  member('Bear', 'druid', 'tank'),
  member('Wall', 'warrior', 'tank'),
  member('Priest', 'priest', 'heal'),
  member('Paladin', 'paladin', 'heal'),
  member('Tree', 'druid', 'heal'),
  member('Mage', 'mage', 'ranged'),
  member('Warlock', 'warlock', 'ranged'),
  member('Hunter', 'hunter', 'ranged'),
  member('Rogue', 'rogue', 'melee'),
]);

describe('Forever draft raids', () => {
  it('gives both new raids and every boss distinct artwork', () => {
    const newKeys = ['barrow-deeps', 'hyjal-summit'];
    const raidIcons = PANES.filter((pane) => newKeys.includes(pane.key)).map((pane) => pane.icon);
    const bossIcons = [...barrowDeepsPane(roster).bosses, ...hyjalSummitPane(roster).bosses].map(
      (boss) => boss.icon,
    );
    const files = [...raidIcons, ...bossIcons].map((icon) => ICONS[icon]);
    expect(files).toHaveLength(23);
    expect(new Set(files).size).toBe(23);
    const existingFiles = PANES.filter((pane) => !newKeys.includes(pane.key)).flatMap((pane) =>
      [pane.icon, ...pane.build(roster, pane.games[0]).bosses.map((boss) => boss.icon)].map(
        (icon) => ICONS[icon],
      ),
    );
    for (const file of files) expect(existingFiles).not.toContain(file);
  });

  it.each([
    ['barrow-deeps', barrowDeepsPane, 8],
    ['hyjal-summit', hyjalSummitPane, 13],
  ] as const)(
    'provides %s encounters with draft notes and complete MRT exports',
    (key, build, count) => {
      const pane = build(roster);
      expect(pane.bosses).toHaveLength(count);
      expect(new Set(pane.bosses.map((b) => b.key)).size).toBe(count);
      const notes = Object.values(JSON.parse(pane.exports[0].text)) as string[];
      expect(notes).toHaveLength(count);
      for (const boss of pane.bosses) {
        expect(boss.note).toContain('Draft assignments');
        expect(boss.note).toContain('unconfirmed');
        expect(notes).toContain(boss.note);
        expect(ICONS[boss.icon]).toBeTruthy();
      }
      expect(PANES.find((pane) => pane.key === key)!.games).toEqual(['forever']);
    },
  );

  it('uses all tanks and evenly distributes healers without class preferences', () => {
    const boss = barrowDeepsPane(roster).bosses[0];
    expect(boss.cards[0].actions.map((a) => nameOf(a.caster))).toEqual(['Bear', 'Wall']);
    expect(boss.cards[1].actions.map((a) => nameOf(a.target))).toEqual(['Bear', 'Wall', 'Bear']);
  });

  it('assigns only eligible players to suggested Hyjal duties', () => {
    const pane = hyjalSummitPane(roster);
    const actions = (key: string, title: string) =>
      pane.bosses.find((b) => b.key === key)!.cards.find((c) => c.title === title)!.actions;
    expect(actions('kathris', 'Draft: Add priority').map((a) => nameOf(a.caster))).toEqual([
      'Mage',
      'Warlock',
      'Hunter',
    ]);
    expect(actions('anara', 'Draft: Controlled dispels').map((a) => nameOf(a.caster))).toEqual([
      'Priest',
      'Paladin',
    ]);
    expect(actions('elder-minderel', 'Draft: Fire burst').map((a) => nameOf(a.caster))).toEqual([
      'Mage',
      'Warlock',
    ]);
    expect(
      actions('anara', 'Draft: Controlled dispels').every((a) =>
        nameOf(a.target).includes('only on raid leader call'),
      ),
    ).toBe(true);
  });

  it.each([barrowDeepsPane, hyjalSummitPane])(
    'handles empty, sparse and tankless raids',
    (build) => {
      for (const slots of [
        [],
        Array(20).fill(undefined),
        [undefined, member('Tree', 'druid', 'heal')],
      ]) {
        const pane = build(new RaidRoster(slots));
        expect(JSON.stringify(pane)).not.toMatch(/undefined|NaN/);
        for (const boss of pane.bosses)
          for (const row of boss.cards.flatMap((c) => c.actions)) {
            expect(row.caster).toBeDefined();
            expect(row.target).toBeDefined();
          }
      }
    },
  );
});
