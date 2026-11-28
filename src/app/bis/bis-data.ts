import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, shareReplay } from 'rxjs';

import { Character, CharacterRole, GameVersion } from '../guild.models';

/** Where an item goes on the character sheet; best-in-slot lists use the same names. */
export type GearSlot =
  | 'head'
  | 'neck'
  | 'shoulders'
  | 'back'
  | 'chest'
  | 'shirt'
  | 'tabard'
  | 'wrists'
  | 'hands'
  | 'waist'
  | 'legs'
  | 'feet'
  | 'ring1'
  | 'ring2'
  | 'trinket1'
  | 'trinket2'
  | 'mainhand'
  | 'mainhand2h'
  | 'offhand'
  | 'ranged'
  | 'relic';

/** The character sheet: two columns of armour and a row of weapons, as in the game. */
export const LEFT_SLOTS: GearSlot[] = [
  'head',
  'neck',
  'shoulders',
  'back',
  'chest',
  'shirt',
  'tabard',
  'wrists',
];
export const RIGHT_SLOTS: GearSlot[] = [
  'hands',
  'waist',
  'legs',
  'feet',
  'ring1',
  'ring2',
  'trinket1',
  'trinket2',
];
export const WEAPON_SLOTS: GearSlot[] = ['mainhand2h', 'mainhand', 'offhand', 'ranged', 'relic'];

export const SLOT_LABELS: Record<GearSlot, string> = {
  head: 'Head',
  neck: 'Neck',
  shoulders: 'Shoulders',
  back: 'Back',
  chest: 'Chest',
  shirt: 'Shirt',
  tabard: 'Tabard',
  wrists: 'Wrists',
  hands: 'Hands',
  waist: 'Waist',
  legs: 'Legs',
  feet: 'Feet',
  ring1: 'Finger',
  ring2: 'Finger',
  trinket1: 'Trinket',
  trinket2: 'Trinket',
  mainhand: 'Main hand',
  mainhand2h: 'Two-hand',
  offhand: 'Off hand',
  ranged: 'Ranged',
  relic: 'Relic',
};

/** Battle.net's slot names. */
export const BATTLENET_SLOTS: Record<string, GearSlot> = {
  head: 'head',
  neck: 'neck',
  shoulder: 'shoulders',
  back: 'back',
  chest: 'chest',
  shirt: 'shirt',
  tabard: 'tabard',
  wrist: 'wrists',
  hands: 'hands',
  waist: 'waist',
  legs: 'legs',
  feet: 'feet',
  finger_1: 'ring1',
  finger_2: 'ring2',
  trinket_1: 'trinket1',
  trinket_2: 'trinket2',
  main_hand: 'mainhand',
  off_hand: 'offhand',
  ranged: 'ranged',
};

export interface BisItem {
  id: number;
  name: string;
  source: string;
}

export interface BisEntry {
  slot: GearSlot;
  item: BisItem;
  alts?: BisItem[];
}

export interface BisSpec {
  /** File name under `bis/<game>/`. */
  id: string;
  classId: string;
  spec: string;
  /** Only where a spec plays two roles, such as feral druids. */
  role?: CharacterRole;
  label: string;
  icon: string;
}

const TBC_SPECS: BisSpec[] = [
  spec('druid-balance', 'druid', 'Balance', 'Balance', 'spell_nature_starfall.jpg'),
  spec('druid-cat', 'druid', 'Feral', 'Feral (cat)', 'ability_druid_catform.jpg', 'melee'),
  spec('druid-bear', 'druid', 'Feral', 'Feral (bear)', 'ability_racial_bearform.jpg', 'tank'),
  spec('druid-restoration', 'druid', 'Restoration', 'Restoration', 'spell_nature_healingtouch.jpg'),
  spec(
    'hunter-bm',
    'hunter',
    'BeastMastery',
    'Beast Mastery',
    'ability_hunter_bestialdiscipline.jpg',
  ),
  spec('hunter-mm', 'hunter', 'Marksmanship', 'Marksmanship', 'ability_hunter_focusedaim.jpg'),
  spec('hunter-survival', 'hunter', 'Survival', 'Survival', 'ability_hunter_camouflage.jpg'),
  spec('mage-arcane', 'mage', 'Arcane', 'Arcane', 'spell_holy_magicalsentry.jpg'),
  spec('mage-fire', 'mage', 'Fire', 'Fire', 'spell_fire_flamebolt.jpg'),
  spec('mage-frost', 'mage', 'Frost', 'Frost', 'spell_frost_arcticwinds.jpg'),
  spec('paladin-holy', 'paladin', 'Holy', 'Holy', 'spell_holy_holybolt.jpg'),
  spec('paladin-protection', 'paladin', 'Protection', 'Protection', 'spell_holy_devotionaura.jpg'),
  spec(
    'paladin-retribution',
    'paladin',
    'Retribution',
    'Retribution',
    'spell_holy_auraoflight.jpg',
  ),
  spec('priest-holy', 'priest', 'Holy', 'Holy', 'spell_holy_guardianspirit.jpg'),
  spec('priest-shadow', 'priest', 'Shadow', 'Shadow', 'spell_shadow_shadowwordpain.jpg'),
  spec('rogue', 'rogue', '', 'Rogue', 'ability_backstab.jpg'),
  spec('shaman-elemental', 'shaman', 'Elemental', 'Elemental', 'spell_nature_lightning.jpg'),
  spec(
    'shaman-enhancement',
    'shaman',
    'Enhancement',
    'Enhancement',
    'spell_nature_lightningshield.jpg',
  ),
  spec(
    'shaman-restoration',
    'shaman',
    'Restoration',
    'Restoration',
    'spell_nature_magicimmunity.jpg',
  ),
  spec('warlock-affliction', 'warlock', 'Affliction', 'Affliction', 'classicon_warlock.jpg'),
  spec(
    'warlock-demonology',
    'warlock',
    'Demonology',
    'Demonology',
    'spell_shadow_metamorphosis.jpg',
  ),
  spec(
    'warlock-destruction',
    'warlock',
    'Destruction',
    'Destruction',
    'spell_shadow_rainoffire.jpg',
  ),
  spec('warrior-arms', 'warrior', 'Arms', 'Arms', 'ability_warrior_savageblow.jpg'),
  spec('warrior-fury', 'warrior', 'Fury', 'Fury', 'ability_warrior_innerrage.jpg'),
  spec(
    'warrior-protection',
    'warrior',
    'Protection',
    'Protection',
    'ability_warrior_defensivestance.jpg',
  ),
];

/** Forever's lists come from Wowhead's class guides; Assassination's guide has no gear yet. */
const FOREVER_SPECS: BisSpec[] = [
  ...TBC_SPECS.filter((s) => s.classId !== 'rogue'),
  spec('priest-discipline', 'priest', 'Discipline', 'Discipline', 'spell_holy_wordfortitude.jpg'),
  spec('rogue-combat', 'rogue', 'Combat', 'Combat', 'ability_backstab.jpg'),
  spec('rogue-subtlety', 'rogue', 'Subtlety', 'Subtlety', 'ability_stealth.jpg'),
].sort((a, b) => a.id.localeCompare(b.id));

/** Specs with a list, per game. */
export const BIS_SPECS: Record<GameVersion, BisSpec[]> = {
  classicann: TBC_SPECS,
  forever: FOREVER_SPECS,
};

export const BIS_PHASE: Record<GameVersion, string> = {
  classicann: 'Phase 3 · Black Temple & Mount Hyjal',
  forever: 'Onyxia, Hyjal Summit & Barrow Deeps',
};

/** The list for a character's class and spec, if its game has one. */
export function bisSpecFor(
  character: Pick<Character, 'class' | 'spec' | 'role' | 'game_version'>,
): BisSpec | null {
  const classId = character.class.toLowerCase();
  const candidates = BIS_SPECS[character.game_version].filter((s) => s.classId === classId);
  // A class with a single list, such as rogues, uses it for every spec.
  if (candidates.length === 1 && candidates[0].spec === '') return candidates[0];
  const bySpec = candidates.filter((s) => s.spec.toLowerCase() === character.spec.toLowerCase());
  return (
    bySpec.find((s) => s.role === character.role) ??
    bySpec.find((s) => !s.role) ??
    bySpec[0] ??
    null
  );
}

/** Whether an item is the best for its slot; rings and trinkets count in either slot. */
export function isBis(list: readonly BisEntry[], slot: GearSlot, itemId: number): boolean {
  const pair: Partial<Record<GearSlot, GearSlot[]>> = {
    ring1: ['ring1', 'ring2'],
    ring2: ['ring1', 'ring2'],
    trinket1: ['trinket1', 'trinket2'],
    trinket2: ['trinket1', 'trinket2'],
    mainhand: ['mainhand', 'mainhand2h'],
    ranged: ['ranged', 'relic'],
  };
  const slots = pair[slot] ?? [slot];
  return list.some((entry) => slots.includes(entry.slot) && entry.item.id === itemId);
}

/** Wowhead's site for each game, for item links and tooltips. */
export const WOWHEAD_PATH: Record<GameVersion, string> = {
  classicann: 'tbc',
  forever: 'forever',
};

/** Folders under `public/bis/`, named as the address names the game. */
const BIS_FOLDER: Record<GameVersion, string> = { classicann: 'tbc', forever: 'forever' };

@Injectable({ providedIn: 'root' })
export class BisService {
  private readonly http = inject(HttpClient);
  private readonly cache = new Map<string, Observable<BisEntry[]>>();

  /** A spec's list; an empty list when it cannot be loaded. */
  list(game: GameVersion, specId: string): Observable<BisEntry[]> {
    const key = `${BIS_FOLDER[game]}/${specId}`;
    let list = this.cache.get(key);
    if (!list) {
      list = this.http.get<BisEntry[]>(`bis/${key}.json`).pipe(
        catchError(() => of([])),
        shareReplay(1),
      );
      this.cache.set(key, list);
    }
    return list;
  }
}

function spec(
  id: string,
  classId: string,
  specName: string,
  label: string,
  icon: string,
  role?: CharacterRole,
): BisSpec {
  return { id, classId, spec: specName, label, icon, role };
}
