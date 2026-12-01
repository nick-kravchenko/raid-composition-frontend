import { Character, CharacterRole } from '../guild.models';

export const ICONS = {
  druid: 'class_druid.jpg',
  hunter: 'class_hunter.jpg',
  mage: 'class_mage.jpg',
  paladin: 'class_paladin.jpg',
  priest: 'class_priest.jpg',
  shaman: 'class_shaman.png',
  warlock: 'class_warlock.jpg',
  aoeTaunt: 'ability_bullrush.jpg',
  knockAway: 'inv_gauntlets_05.jpg',
  kick: 'ability_kick.jpg',
  protection: 'ability_warrior_defensivestance.jpg',
  sunderArmor: 'ability_warrior_sunder.jpg',
  soulStone: 'inv_misc_orb_04.jpg',
  intellect: 'spell_holy_arcaneintellect.jpg',
  dispel: 'spell_holy_dispelmagic.jpg',
  fearWard: 'spell_holy_excorcism.jpg',
  fear: 'spell_shadow_possession.png',
  freezingTrap: 'spell_frost_chainsofice.jpg',
  holyLight: 'spell_holy_holybolt.jpg',
  wordOfFortitude: 'spell_holy_wordfortitude.jpg',
  divineSpirit: 'spell_holy_divinespirit.jpg',
  shadowProtection: 'spell_shadow_antishadow.jpg',
  healingTouch: 'spell_nature_healingtouch.jpg',
  polymorph: 'spell_nature_polymorph.jpg',
  motw: 'spell_nature_regeneration.jpg',
  coe: 'spell_shadow_chilltouch.jpg',
  cor: 'spell_shadow_unholystrength.jpg',
  healingWave: 'spell_nature_magicimmunity.jpg',
  misdirect: 'ability_hunter_misdirect.png',
  taintedCore: 'spell_nature_elementalshields.jpg',
  wateryGrave: 'spell_frost_arcticwinds.jpg',
  staticCharge: 'spell_nature_lightningoverload.jpg',
  layOnHands: 'spell_holy_layonhands.jpg',
  tranquilizingShot: 'spell_nature_drowsy.jpg',
  decurse: 'spell_nature_removecurse.jpg',
  blackwingLair: 'raids-blackwing-lair.webp',
  barrowDeeps: 'BTNIllidanPrisonWagon.png',
  hyjalSummit: 'BTNTreeOfEternity.png',
  chillhowl: 'BTNPolarFurbolg.png',
  elderTangleclaw: 'BTNBearForm.png',
  khalith: 'BTNSpiderBlack.png',
  wellOfSorrow: 'BTNCorruptedMoonWell.png',
  amethrax: 'BTNRockGolem.png',
  dellynar: 'BTNDruidOfTheClaw.png',
  ravusAndDarlissa: 'BTNSpiderGreen.png',
  sonya: 'BTNHeroWarden.png',
  bandalar: 'BTNKeeperOfTheGrove.png',
  ancientOfDecay: 'BTNCorruptedAncientOfWar.png',
  timeLostBattalion: 'BTNSkeletonArcher.png',
  sylvestris: 'BTNHuntress.png',
  oldGloomlurker: 'BTNJungleBeast.png',
  gharalis: 'BTNSnapDragon.png',
  kathris: 'BTNBanshee.png',
  anara: 'BTNHeroMoonPriestess.png',
  elderMinderel: 'BTNFurion.png',
  trackerStillwind: 'BTNShandris.png',
  councilOfThorns: 'BTNDruidOfTheTalon.png',
  nythus: 'BTNGreenDragon.png',
  wildKing: 'BTNHeroArchDruid.png',
  raidWide: 'BTNFortress.webp',
  magtheridon: 'pit-lord.gif',
  tempestKeep: 'hero-blood-elf-prince.png',
  hydross: 'BTNSeaElemental.webp',
  lurkerBelow: 'BTNSeaTurtleGreen.webp',
  leotheras: 'BTNEvilIllidan.webp',
  karathress: 'BTNNagaMyrmidonRoyalGuard.webp',
  morogrim: 'BTNSeaGiant.webp',
  ladyVashj: 'naga-sea-witch.png',
  alar: 'BTNPhoenixEgg.png',
  voidReaver: 'BTNArmorGolem.png',
  solarian: 'BTNSorceress.png',
  kaelthas: 'BTNHeroBloodElfPrince.png',
  rageWinterchill: 'BTNHeroLich.webp',
  anetheron: 'BTNTichondrius.webp',
  kazrogal: 'BTNDoomGuard.webp',
  azgalor: 'BTNPitLord.webp',
  archimonde: 'BTNArchimonde.webp',
  najentus: 'BTNSeaTurtleRed.webp',
  supremus: 'BTNInfernal.webp',
  shadeOfAkama: 'BTNDranai.png',
  teronGorefiend: 'BTNAcolyte.webp',
  gurtoggBloodboil: 'BTNChaosPeon.webp',
  reliquaryOfSouls: 'BTNWispSplode.webp',
  motherShahraz: 'BTNBlueDemoness.webp',
  illidariCouncil: 'BTNBloodElfPeasant.webp',
  skull: 'IconSmall_RaidSkull.webp',
  cross: 'IconSmall_RaidCross.webp',
  square: 'IconSmall_RaidSquare.webp',
  moon: 'IconSmall_RaidMoon.webp',
  triangle: 'IconSmall_RaidTriangle.webp',
  diamond: 'IconSmall_RaidDiamond.webp',
  circle: 'IconSmall_RaidCircle.webp',
  star: 'IconSmall_RaidStar.webp',
} as const;

export type IconName = keyof typeof ICONS;
export type Who = Character | string | undefined;

export const MARKS: IconName[] = [
  'skull',
  'cross',
  'square',
  'moon',
  'triangle',
  'diamond',
  'circle',
  'star',
];

export interface Action {
  caster: Who;
  target: Who;
  icon?: IconName;
  /** Replaces the target in exported notes. */
  noteTarget?: string;
}

/** A text to copy: a raid note or an addon import string. */
export interface TextExport {
  label: string;
  text: string;
}

export interface Card {
  icon: IconName;
  title: string;
  actions: Action[];
  export?: TextExport;
}

export interface Boss {
  key: string;
  icon: IconName;
  title: string;
  cards: Card[];
  note?: string;
  plan?: string;
}

export interface Pane {
  bosses: Boss[];
  exports: TextExport[];
}

type ClassName =
  'warrior' | 'paladin' | 'hunter' | 'rogue' | 'priest' | 'shaman' | 'mage' | 'warlock' | 'druid';

export function nameOf(who: Who, fallback = '-'): string {
  return typeof who === 'string' ? who : (who?.name ?? fallback);
}

/** The raid's slots in order; positions matter because groups of five have duties. */
export class RaidRoster {
  readonly members: Character[];

  constructor(
    readonly slots: readonly (Character | undefined)[],
    /** The viewer, who is shown every click assignment in notes. */
    readonly viewerId?: string,
  ) {
    this.members = slots.filter((c): c is Character => !!c);
  }

  pick(className: ClassName, role: CharacterRole, ...specs: string[]): Character[] {
    return this.members.filter(
      (c) =>
        c.class === className && c.role === role && (specs.length === 0 || specs.includes(c.spec)),
    );
  }

  withRole(role: CharacterRole): Character[] {
    return this.members.filter((c) => c.role === role);
  }

  withClass(className: ClassName): Character[] {
    return this.members.filter((c) => c.class === className);
  }

  groups(): (Character | undefined)[][] {
    return Array.from({ length: Math.ceil(this.slots.length / 5) }, (_, i) =>
      this.slots.slice(i * 5, i * 5 + 5),
    );
  }

  /** Healers by how well they keep a tank alive. */
  tankHealers(): Character[] {
    return [
      ...this.pick('paladin', 'heal', 'Holy'),
      ...this.pick('shaman', 'heal', 'Restoration'),
      ...this.pick('priest', 'heal', 'Discipline', 'Holy'),
      ...this.pick('druid', 'heal', 'Restoration', 'Dreamstate'),
    ];
  }

  protectionPaladin(): Character | undefined {
    return this.pick('paladin', 'tank', 'Protection')[0];
  }
}

export function isAreaHealer(character: Character): boolean {
  return (
    (character.class === 'shaman' && character.spec === 'Restoration') ||
    (character.class === 'priest' && character.spec === 'Holy')
  );
}

export function isSingleTargetHealer(character: Character): boolean {
  return (
    (character.class === 'priest' && character.spec === 'Discipline') ||
    (character.class === 'paladin' && character.spec === 'Holy') ||
    (character.class === 'druid' && character.spec === 'Restoration')
  );
}

export function card(icon: IconName, title: string, actions: Action[]): Card {
  return { icon, title, actions };
}

export function pairUp(characters: Character[]): Action[] {
  const actions: Action[] = [];
  for (let i = 0; i < characters.length; i += 2)
    actions.push({ caster: characters[i], target: characters[i + 1] ?? '-' });
  return actions;
}

/** Spreads the raid groups evenly, extra groups going to the first casters. */
export function perGroup(casters: Character[], groupCount: number, icon: IconName): Action[] {
  const actions: Action[] = [];
  let group = 1;
  casters.forEach((caster, i) => {
    const share =
      Math.floor(groupCount / casters.length) + (i < groupCount % casters.length ? 1 : 0);
    for (let n = 0; n < share; n++) actions.push({ caster, target: `Group ${group++}`, icon });
  });
  return actions;
}

/**
 * Camps of ranged and healers that keep raid groups together, spreading area healers first. Camp
 * sizes are compared with or without the group being placed, which breaks ties differently.
 */
export function rangedCamps(raid: RaidRoster, countIncomingGroup: boolean): Card[] {
  const camps: Character[][] = [[], [], []];
  const areaHealers = [0, 0, 0];
  const singleTargetHealers = [0, 0, 0];
  const groups = raid
    .groups()
    .map((group) => group.filter((c): c is Character => c?.role === 'ranged' || c?.role === 'heal'))
    .filter((group) => group.length > 0)
    .sort(
      (left, right) =>
        right.filter(isAreaHealer).length - left.filter(isAreaHealer).length ||
        right.length - left.length,
    );

  for (const group of groups) {
    const groupAreaHealers = group.filter(isAreaHealer).length;
    const penalty = (camp: number) => (groupAreaHealers > 0 && areaHealers[camp] > 0 ? 1 : 0);
    const size = (camp: number) => camps[camp].length + (countIncomingGroup ? group.length : 0);
    const [camp] = [0, 2, 1].sort(
      (left, right) =>
        penalty(left) - penalty(right) ||
        size(left) - size(right) ||
        singleTargetHealers[left] - singleTargetHealers[right],
    );
    camps[camp].push(...group);
    areaHealers[camp] += groupAreaHealers;
    singleTargetHealers[camp] += group.filter(isSingleTargetHealer).length;
  }

  return ['Left', 'Middle', 'Right'].map((name, i) =>
    card('hunter', `${name} Camp`, pairUp(camps[i])),
  );
}

// Notes for the Method Raid Tools addon

const arrow = (action: Action) =>
  `${nameOf(action.caster)} -> ${action.noteTarget ?? nameOf(action.target)}`;

export function spacedNote(title: string, cards: Card[]): string {
  return (
    `${title}\n` +
    cards.map((c) => `\n${c.title}\n` + c.actions.map((a) => `${arrow(a)}\n`).join('')).join('')
  );
}

/** Camps are lists of people; everything else is who does what. */
export function campNote(title: string, cards: Card[]): string {
  const lines = cards.flatMap((c) => [
    c.title,
    ...c.actions.map((action) =>
      c.title.endsWith(' Camp')
        ? [nameOf(action.caster), nameOf(action.target)].filter((n) => n !== '-').join(', ')
        : arrow(action),
    ),
    '',
  ]);
  return [title, '', ...lines].join('\n').trim();
}

/** Plain cards first, then groups as lists with a personal line for every member. */
export function positionNote(title: string, cards: Card[], plainCount: number): string {
  const groups = cards.slice(plainCount).map((c) => ({
    title: c.title,
    members: c.actions
      .flatMap((action) => [nameOf(action.caster), nameOf(action.target)])
      .filter((n) => n !== '-'),
  }));
  return (
    `${title}\n` +
    cards
      .slice(0, plainCount)
      .map((c) => `\n${c.title}\n` + c.actions.map((a) => `${arrow(a)}\n`).join(''))
      .join('') +
    '\n' +
    groups.map((group) => `${group.title}: ${group.members.join(', ')}\n`).join('') +
    '\n' +
    groups
      .flatMap((group) =>
        group.members.map((n) => `{p:${n}}\nYOU ARE IN ${group.title.toUpperCase()}{/p}`),
      )
      .join('')
  );
}

export function tankHealerNote(raid: RaidRoster): string {
  const ferals = raid.pick('druid', 'tank', 'Feral');
  const paladin = raid.protectionPaladin();
  const healers = raid.tankHealers();
  const line = (mark: string, tank: Who, assigned: (Character | undefined)[]) =>
    `{${mark}} - ${nameOf(tank, `${mark} tank`)} - ${assigned
      .filter((c) => !!c)
      .map((c) => nameOf(c))
      .join(' ')}`;
  return [
    'Tanks/Heals (2 mobs)',
    line('skull', ferals[0], [healers[0], healers[2]]),
    line('cross', paladin, [healers[1], healers[3]]),
    '',
    'Tanks/Heals (many mobs)',
    line('skull', ferals[0], [healers[0]]),
    line('cross', paladin, healers.slice(2)),
    line('square', ferals[1], [healers[1]]),
    '',
  ].join('\n');
}

/** Every note of a raid as one object, in the form the MRT note importer reads. */
export function noteBundle(notes: [string, string][]): TextExport {
  const bundle = Object.fromEntries(notes.map(([label, text], i) => [`${i + 1}. ${label}`, text]));
  return { label: 'MRT notes', text: JSON.stringify(bundle, null, 2) };
}
