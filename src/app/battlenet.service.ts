import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE } from './app.tokens';
import { GameVersion } from './guild.models';

export interface BattleNetSync {
  id: string;
  game_version: GameVersion;
  state: 'queued' | 'running' | 'succeeded' | 'partial' | 'failed' | 'reconnect_required';
  last_success_at: string | null;
  last_finished_at: string | null;
  next_run_at: string;
  imported_count: number;
  failed_count: number;
  error_code: string | null;
}
export interface BattleNetConnection {
  connected: boolean;
  battletag: string | null;
  reconnect_required: boolean;
  token_expires_at: string | null;
  imports: BattleNetSync[];
}
export interface GuildSuggestion {
  id: string;
  game_version: GameVersion;
  guild_name: string;
  realm_slug: string | null;
  guild_rank: number | null;
  provider_guild_id: number;
  existing_guild_id: string | null;
  eligible: boolean;
}
export interface GuildImportResult {
  guild_id: string;
  imported_count: number;
  failed_count: number;
  state: 'succeeded' | 'partial';
}
export interface GuildDiscovery {
  connection: BattleNetConnection;
  suggestions: GuildSuggestion[];
}
export const activeSync = (imports: BattleNetSync[]) =>
  imports.some((item) => item.state === 'queued' || item.state === 'running');
export const gameLabel = (version: GameVersion) =>
  version === 'forever' ? 'WoW Forever' : 'TBC Anniversary';
/** Realm slugs such as `wild-growth` read as `Wild Growth`; display names are unchanged. */
export const realmLabel = (realm: string) =>
  realm.replace(
    /(^|-)(\p{Ll})/gu,
    (_, dash: string, letter: string) => (dash ? ' ' : '') + letter.toUpperCase(),
  );
export function battleNetError(error: unknown): string {
  const code =
    error instanceof HttpErrorResponse
      ? error.error?.error?.code
      : typeof error === 'string'
        ? error
        : '';
  switch (code) {
    case 'battlenet.reconnect_required':
      return 'Reconnect Battle.net to continue importing your characters.';
    case 'battlenet.guild_rank_required':
      return 'Only the two highest in-game guild ranks can import this guild. Refresh your suggestions if your rank changed.';
    case 'battlenet.ownership_required':
      return 'Battle.net could not confirm character ownership. Refresh your characters and try again.';
    case 'battlenet.account_link_conflict':
      return 'This Battle.net account is already connected to another user, or differs from your connected account.';
    case 'battlenet.invalid_oauth_state':
      return 'This connection link expired or was already used. Start connecting again from your profile.';
    case 'battlenet.rate_limited':
      return 'Battle.net is busy. Wait before trying again.';
    case 'battlenet.partial_import':
      return 'Some character or guild details are unavailable. Imported characters were retained; you can retry.';
    case 'battlenet.discovery_not_found':
      return 'This suggestion changed. Refresh your guild suggestions and try again.';
    case 'battlenet.ambiguous_character':
      return 'Existing duplicate character records need to be resolved before this import can finish.';
    case 'battlenet.character_owner_conflict':
      return 'A matching character is already bound to another user. Its ownership was preserved.';
    case 'battlenet.ambiguous_guild':
      return 'Several of your site guilds match this guild. Rename or delete the extra ones, then import again.';
    case 'battlenet.stale_roster':
      return 'A newer roster was imported. Refresh and try again.';
    default:
      return 'Battle.net data could not be imported. Check your connection and try again.';
  }
}

@Injectable({ providedIn: 'root' })
export class BattleNetService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_BASE);
  private readonly platform = inject(PLATFORM_ID);
  status(): Observable<BattleNetConnection> {
    return this.http.get<BattleNetConnection>(`${this.api}/auth/battlenet`, {
      withCredentials: true,
    });
  }
  async connect(): Promise<void> {
    const { url } = await firstValueFrom(
      this.http.post<{ url: string }>(
        `${this.api}/auth/battlenet/url`,
        {},
        { withCredentials: true },
      ),
    );
    if (isPlatformBrowser(this.platform)) window.location.assign(url);
  }
  callback(body: {
    code?: string;
    state: string;
    error?: string;
  }): Observable<BattleNetConnection> {
    return this.http.post<BattleNetConnection>(`${this.api}/auth/battlenet/callback`, body, {
      withCredentials: true,
    });
  }
  syncCharacters(): Observable<BattleNetConnection> {
    return this.http.post<BattleNetConnection>(
      `${this.api}/auth/battlenet/sync`,
      {},
      { withCredentials: true },
    );
  }
  discovery(): Observable<GuildDiscovery> {
    return this.http.get<GuildDiscovery>(`${this.api}/guilds/discovery`, { withCredentials: true });
  }
  refreshDiscovery(): Observable<BattleNetConnection> {
    return this.http.post<BattleNetConnection>(
      `${this.api}/guilds/discovery/sync`,
      {},
      { withCredentials: true },
    );
  }
  importGuild(discoveryId: string): Observable<GuildImportResult> {
    return this.http.post<GuildImportResult>(
      `${this.api}/guilds/import`,
      { discovery_id: discoveryId },
      { withCredentials: true },
    );
  }
  guildStatus(id: string): Observable<{ imports: BattleNetSync[] }> {
    return this.http.get<{ imports: BattleNetSync[] }>(`${this.api}/guilds/${id}/sync`, {
      withCredentials: true,
    });
  }
  syncGuild(id: string): Observable<{ imports: BattleNetSync[] }> {
    return this.http.post<{ imports: BattleNetSync[] }>(
      `${this.api}/guilds/${id}/sync`,
      {},
      { withCredentials: true },
    );
  }
}
