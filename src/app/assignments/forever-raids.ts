import {
  Boss,
  Card,
  IconName,
  Pane,
  RaidRoster,
  card,
  noteBundle,
  spacedNote,
} from './assignment.models';

const DRAFT =
  'Draft assignments: generic roster duties and untested suggestions from datamined spell text. Boss order and mechanics are unconfirmed.';

interface DraftEncounter {
  key: string;
  title: string;
  icon: IconName;
  hint?: string;
  duty?: 'souls' | 'marks' | 'fire' | 'dream' | 'spirits';
}

// Achievement/client lists, not a confirmed progression order.
export const BARROW_DEEPS: readonly DraftEncounter[] = [
  {
    key: 'chillhowl',
    icon: 'chillhowl',
    title: 'Chillhowl',
    hint: 'Some earlier lists use Deepscar Matriarch for this slot; the encounter name is unconfirmed.',
  },
  { key: 'elder-tangleclaw', icon: 'elderTangleclaw', title: 'Elder Tangleclaw' },
  { key: 'khalith', icon: 'khalith', title: 'Khalith the Dreadspinner' },
  { key: 'well-of-sorrow', icon: 'wellOfSorrow', title: 'Well of Sorrow' },
  { key: 'amethrax', icon: 'amethrax', title: 'Amethrax' },
  { key: 'dellynar', icon: 'dellynar', title: "Del'lynar Songwood" },
  { key: 'ravus-and-darlissa', icon: 'ravusAndDarlissa', title: 'Ravus and Darlissa' },
  { key: 'sonya', icon: 'sonya', title: 'Sonya Darkhallow' },
];

export const HYJAL_SUMMIT: readonly DraftEncounter[] = [
  { key: 'bandalar', icon: 'bandalar', title: 'Bandalar' },
  {
    key: 'ancient-of-decay',
    icon: 'ancientOfDecay',
    title: 'Ancient of Decay',
    hint: 'A possible Nature breath is datamined; raid damage and timing need verification.',
  },
  {
    key: 'time-lost-battalion',
    icon: 'timeLostBattalion',
    title: 'Time-Lost Battalion',
    hint: 'Time-Lost Arrow appears in client spell text; target handling is unconfirmed.',
  },
  {
    key: 'sylvestris',
    icon: 'sylvestris',
    title: 'Sylvestris Dusksong',
    hint: 'Datamined links to Stormwraith and shared health; encounter handling is unconfirmed.',
  },
  {
    key: 'old-gloomlurker',
    icon: 'oldGloomlurker',
    title: 'Old Gloomlurker',
    hint: 'Renewing Fog appears in spell text. Verify who it heals before planning movement.',
  },
  { key: 'gharalis', icon: 'gharalis', title: 'Gharalis the Abyssal' },
  {
    key: 'kathris',
    icon: 'kathris',
    title: 'Kathris the Haunted',
    hint: 'Datamined souls, Soul Rip and fear. Verify dispel consequences before dispelling.',
    duty: 'souls',
  },
  {
    key: 'anara',
    icon: 'anara',
    title: 'Anara Chillwind',
    hint: 'Datamined marks leave hazards; Singularity is lethal. Confirm safe mark placement and removal.',
    duty: 'marks',
  },
  {
    key: 'elder-minderel',
    icon: 'elderMinderel',
    title: 'Elder Minderel',
    hint: 'Crystallize suggests a Fire vulnerability window; its trigger is unconfirmed.',
    duty: 'fire',
  },
  { key: 'tracker-stillwind', icon: 'trackerStillwind', title: 'Tracker Stillwind' },
  { key: 'council-of-thorns', icon: 'councilOfThorns', title: 'Council of Thorns' },
  {
    key: 'nythus',
    icon: 'nythus',
    title: 'Nythus the Dreambound',
    hint: 'Emerald Stasis and Dream effects are datamined; entry, exit and timing are unconfirmed.',
    duty: 'dream',
  },
  {
    key: 'wild-king',
    icon: 'wildKing',
    title: 'The Wild King',
    hint: 'Datamined forms, spirits, pools and fear; phase timings and responses need verification.',
    duty: 'spirits',
  },
];

function draftPane(raid: RaidRoster, encounters: readonly DraftEncounter[]): Pane {
  const tanks = raid.withRole('tank');
  const healers = raid.withRole('heal');
  const ranged = raid.withRole('ranged');
  const dispellers = healers.filter((c) => c.class === 'priest' || c.class === 'paladin');

  const bosses: Boss[] = encounters.map((encounter) => {
    const cards: Card[] = [
      card(
        'protection',
        'Draft: Tanks',
        tanks.map((caster, i) => ({
          caster,
          target: i === 0 ? 'Main tank' : i === 1 ? 'Off-tank' : 'Backup tank',
          icon: 'protection',
        })),
      ),
      card(
        'holyLight',
        'Draft: Healing',
        healers.map((caster, i) => ({
          caster,
          target: tanks.length ? tanks[i % tanks.length] : 'Raid',
          icon: 'holyLight',
        })),
      ),
    ];

    if (encounter.duty === 'souls' || encounter.duty === 'spirits') {
      cards.push(
        card(
          'skull',
          'Draft: Add priority',
          ranged.map((caster) => ({
            caster,
            target:
              encounter.duty === 'souls' ? 'Souls / Phantasms (verify)' : 'Wild Spirits (verify)',
          })),
        ),
      );
    }
    if (encounter.duty === 'marks' || encounter.duty === 'souls') {
      cards.push(
        card(
          'dispel',
          'Draft: Controlled dispels',
          dispellers.slice(0, 2).map((caster, i) => ({
            caster,
            target:
              i === 0 ? 'Primary — only on raid leader call' : 'Backup — only on raid leader call',
            icon: 'dispel',
          })),
        ),
      );
    }
    if (encounter.duty === 'fire') {
      cards.push(
        card(
          'mage',
          'Draft: Fire burst',
          ranged
            .filter((c) => c.class === 'mage' || c.class === 'warlock')
            .map((caster) => ({ caster, target: 'Crystallize window (verify)' })),
        ),
      );
    }
    if (encounter.duty === 'dream') {
      cards.push(
        card('raidWide', 'Draft: Dream coordination', [
          { caster: 'Raid leader', target: 'Call Dream entry / exit after verifying mechanics' },
        ]),
      );
    }

    const context =
      DRAFT +
      '\n' +
      (encounter.hint ??
        'No verified encounter-specific tactics available; starter tank and healer duties only.');
    return {
      key: encounter.key,
      title: encounter.title,
      icon: encounter.icon,
      cards,
      note: context + '\n\n' + spacedNote(encounter.title, cards),
    };
  });

  return {
    bosses,
    exports: [noteBundle(bosses.map((boss) => [boss.title, boss.note!]))],
  };
}

export const barrowDeepsPane = (raid: RaidRoster): Pane => draftPane(raid, BARROW_DEEPS);
export const hyjalSummitPane = (raid: RaidRoster): Pane => draftPane(raid, HYJAL_SUMMIT);
