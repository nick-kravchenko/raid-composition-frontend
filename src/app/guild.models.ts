export type GuildRole = 'applicant' | 'raider' | 'officer' | 'admin';
export type GuildRegion = 'us' | 'eu' | 'kr' | 'tw' | 'cn';
export type GuildFaction = 'alliance' | 'horde';
export type GameVersion = 'classicann' | 'forever';

export interface Guild {
  id: string;
  /** Short code for links, e.g. /guilds/x7kp2q. */
  code: string;
  name: string;
  realm: string;
  region: GuildRegion;
  faction: GuildFaction;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  membership_role: GuildRole | null;
  /** Games this guild is imported for or has characters in. */
  game_versions?: GameVersion[];
  /** The guild on Warcraft Logs, which Forever characters are found through. */
  warcraftlogs_guild_id?: number | null;
}

export interface GuildMemberDiscord {
  id: string;
  username: string | null;
  global_name: string | null;
  /** Nickname in the guild's linked Discord server, when the member is in it. */
  server_nick?: string | null;
  /** What the guild's Discord server shows for this member, falling back to the login profile. */
  display_name?: string | null;
  avatar_url: string;
}

export interface GuildMember {
  user_id: string;
  role: GuildRole;
  discord: GuildMemberDiscord;
  created_at: string;
  updated_at: string;
}

export interface GuildsResponse {
  guilds: Guild[];
}

export interface GuildResponse {
  guild: Guild;
}

export interface GuildMembersResponse {
  members: GuildMember[];
}

export type CharacterRole = 'unknown' | 'tank' | 'heal' | 'melee' | 'ranged';
export type CharacterRank = 'main' | 'alt';

export interface CharacterOwner {
  discord_id: string;
  display_name: string | null;
  /** Nickname in the guild's linked Discord server, when the owner is a member. */
  server_nick?: string | null;
}

/** The Discord server a guild is linked to. */
export interface DiscordServer {
  id: string;
  name: string;
  icon_url: string | null;
  /** False once the bot was removed from the server; members then count as gone. */
  bot_present: boolean;
  member_count: number;
  last_full_sync_at: string | null;
}

export interface DiscordLink {
  linked: boolean;
  server: DiscordServer | null;
}

export interface DiscordInstallResult {
  guild_id: string;
  guild_code: string;
  server: DiscordServer;
}

export interface Character {
  id: string;
  /** Highest level Battle.net reported; null until a roster sync or profile fetch reports one. */
  level?: number | null;
  guild_id: string | null;
  game_version: GameVersion;
  user_id: string | null;
  player_name: string | null;
  owner: CharacterOwner | null;
  can_manage: boolean;
  provider_managed?: boolean;
  can_release_owner?: boolean;
  name: string;
  region: string;
  server: string | null;
  class: string;
  race: string;
  spec: string;
  role: CharacterRole;
  /** Chosen by hand instead of following the imported talents. */
  spec_manual?: boolean;
  talents?: { name: string; points: number }[] | null;
  talent_spec?: string | null;
  /** Set when a composition flexes the character: its own spec and role, before the flex. */
  flexed?: boolean;
  main_spec?: string;
  main_role?: CharacterRole;
  /** Effective rank: the override, or the automatic rank. */
  rank: CharacterRank;
  rank_override?: CharacterRank | null;
  automatic_rank?: CharacterRank;
  guild_rank?: number | null;
  guild_rank_name?: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CharacterPreferences {
  spec: string;
  role: CharacterRole;
  /** `auto` follows the guild's in-game rank mapping. */
  rank: CharacterRank | 'auto';
  player_name: string | null;
}

export interface GuildRank {
  game_version: GameVersion;
  guild_rank: number;
  guild_rank_name: string | null;
  character_rank: CharacterRank | null;
  character_count: number;
}

export interface RankMapping {
  guild_rank: number;
  character_rank: CharacterRank | null;
  name: string | null;
}

export interface CompositionRaid {
  title: string;
  slots: (string | null)[];
  bench: string[];
}

/** A spec a character plays in one composition instead of their own. */
export interface FlexSpec {
  spec: string;
  role: CharacterRole;
}

/** Flexed specs by character id. */
export type CompositionFlex = Record<string, FlexSpec>;

export interface Composition {
  id: string;
  /** Number within the guild, for links. */
  number: number;
  guild_id: string;
  game_version: GameVersion;
  name: string;
  raid_size: number;
  raids: CompositionRaid[];
  /** Absent from servers that predate flex specs. */
  flex?: CompositionFlex;
  revision: number;
  created_at: string;
  updated_at: string;
}

export interface CharactersResponse {
  characters: Character[];
}

/** An item the character wears, as Battle.net reports it. */
export interface EquippedItem {
  /** Battle.net's slot, lower-cased: head, finger_1, main_hand, ... */
  slot: string;
  id: number;
  name: string | null;
  quality: string | null;
  item_level: number | null;
  enchant_id: number | null;
  gem_ids: number[];
  /** Pieces of the item's set worn with it, for the set bonus in its tooltip. */
  set_item_ids: number[];
}

export interface CharacterBattleNetSnapshot {
  avatar_url: string | null;
  main_raw_url?: string | null;
  race_name?: string | null;
  class_name?: string | null;
  level: number | null;
  equipped_item_level: number | null;
  active_spec_name: string | null;
  faction: string | null;
  equipment?: EquippedItem[] | null;
  error: string | null;
  fetched_at: string | null;
}

/** A full run of a raid: on bosses, on bosses and trash, or by healing. */
export interface RaidRankRow {
  kind: 'bosses' | 'bosses_trash' | 'healing';
  rank_percent: number | null;
  best_amount: number | null;
  median_percent: number | null;
  total_kills: number;
}

export interface RaidRanking {
  key: string;
  name: string;
  /** False while Warcraft Logs has no ranked encounter for the raid. */
  ranked: boolean;
  rows: RaidRankRow[];
}

export interface RaidRankings {
  version: 2;
  metric: 'dps' | 'hps';
  raids: RaidRanking[];
}

export interface CharacterWarcraftLogsSnapshot {
  warcraftlogs_character_id?: number | null;
  /** Older snapshots hold Warcraft Logs' raw zone rankings instead. */
  rankings?: RaidRankings | Record<string, unknown> | null;
  best_performance_average: number | null;
  median_performance_average: number | null;
  total_kills: number;
  partial: boolean;
  error: string | null;
  fetched_at: string | null;
}

export interface CharacterDetail extends Character {
  battlenet: CharacterBattleNetSnapshot | null;
  warcraftlogs: CharacterWarcraftLogsSnapshot | null;
}

export interface CharacterDetailResponse {
  character: CharacterDetail;
}
