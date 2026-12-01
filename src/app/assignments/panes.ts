import { GameVersion } from '../guild.models';
import { blackTemplePane } from './black-temple';
import { blackwingLairPane } from './blackwing-lair';
import { barrowDeepsPane, hyjalSummitPane } from './forever-raids';
import { hyjalPane } from './hyjal';
import { IconName, Pane, RaidRoster } from './assignment.models';
import { raidWidePane } from './raid-wide';
import { sscPane } from './ssc';
import { t4Pane } from './t4';
import { tkPane } from './tk';

export interface PaneOption {
  key: string;
  label: string;
  icon: IconName;
  /** Games whose raids the pane plans. */
  games: GameVersion[];
  /** Builds the pane for a raid of the given game. */
  build: (raid: RaidRoster, game: GameVersion) => Pane;
}

export const PANES: PaneOption[] = [
  {
    key: 'raid-wide',
    label: 'Raid wide',
    icon: 'raidWide',
    games: ['classicann', 'forever'],
    build: raidWidePane,
  },
  {
    key: 't4',
    label: 'Gruul & Magtheridon',
    icon: 'magtheridon',
    games: ['classicann'],
    build: t4Pane,
  },
  {
    key: 'ssc',
    label: 'Serpentshrine Cavern',
    icon: 'ladyVashj',
    games: ['classicann'],
    build: sscPane,
  },
  { key: 'tk', label: 'Tempest Keep', icon: 'tempestKeep', games: ['classicann'], build: tkPane },
  {
    key: 'hyjal',
    label: 'Mount Hyjal',
    icon: 'archimonde',
    games: ['classicann'],
    build: hyjalPane,
  },
  {
    key: 'bt',
    label: 'Black Temple',
    icon: 'leotheras',
    games: ['classicann'],
    build: blackTemplePane,
  },
  {
    key: 'barrow-deeps',
    label: 'Barrow Deeps (Draft)',
    icon: 'barrowDeeps',
    games: ['forever'],
    build: barrowDeepsPane,
  },
  {
    key: 'hyjal-summit',
    label: 'Hyjal Summit (Draft)',
    icon: 'hyjalSummit',
    games: ['forever'],
    build: hyjalSummitPane,
  },
  {
    key: 'bwl',
    label: 'Blackwing Lair',
    icon: 'blackwingLair',
    games: ['forever'],
    build: blackwingLairPane,
  },
];
