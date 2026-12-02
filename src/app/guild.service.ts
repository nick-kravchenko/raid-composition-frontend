import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { API_BASE } from './app.tokens';
import {
  Character,
  CharacterPreferences,
  GameVersion,
  GuildRank,
  CharactersResponse,
  DiscordInstallResult,
  DiscordLink,
  Guild,
  GuildMember,
  GuildMembersResponse,
  GuildResponse,
  GuildsResponse,
  RankMapping,
} from './guild.models';
import { isUuid } from './links';

@Injectable({ providedIn: 'root' })
export class GuildService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = inject(API_BASE);

  /** Keeps the guild with the account as the one the app shows. */
  selectGuild(id: string): Observable<void> {
    return this.http.put<void>(
      `${this.apiBase}/guilds/${id}/select`,
      {},
      { withCredentials: true },
    );
  }

  listGuilds(): Observable<Guild[]> {
    return this.http
      .get<GuildsResponse>(`${this.apiBase}/guilds`, { withCredentials: true })
      .pipe(map((res) => res.guilds));
  }

  /** A guild by its link reference: the short code, or the id that older links carry. */
  resolveGuild(ref: string): Observable<Guild> {
    return isUuid(ref)
      ? this.getGuild(ref)
      : this.http
          .get<GuildResponse>(`${this.apiBase}/guilds/by-code/${encodeURIComponent(ref)}`, {
            withCredentials: true,
          })
          .pipe(map((res) => res.guild));
  }

  getGuild(id: string): Observable<Guild> {
    return this.http
      .get<GuildResponse>(`${this.apiBase}/guilds/${id}`, { withCredentials: true })
      .pipe(map((res) => res.guild));
  }

  listMembers(id: string): Observable<GuildMember[]> {
    return this.http
      .get<GuildMembersResponse>(`${this.apiBase}/guilds/${id}/members`, { withCredentials: true })
      .pipe(map((res) => res.members));
  }

  listCharacters(id: string): Observable<Character[]> {
    return this.http
      .get<CharactersResponse>(`${this.apiBase}/guilds/${id}/characters`, { withCredentials: true })
      .pipe(map((res) => res.characters));
  }

  updateCharacter(id: string, payload: CharacterPreferences): Observable<Character> {
    return this.http
      .put<{ character: Character }>(`${this.apiBase}/characters/${id}`, payload, {
        withCredentials: true,
      })
      .pipe(map((res) => res.character));
  }

  /** Undoes a manual binding; ownership verified by Battle.net cannot be released. */
  releaseOwner(id: string): Observable<Character> {
    return this.http
      .delete<{ character: Character }>(`${this.apiBase}/characters/${id}/owner`, {
        withCredentials: true,
      })
      .pipe(map((res) => res.character));
  }

  listRanks(guildId: string): Observable<GuildRank[]> {
    return this.http
      .get<{ ranks: GuildRank[] }>(`${this.apiBase}/guilds/${guildId}/rank-mappings`, {
        withCredentials: true,
      })
      .pipe(map((res) => res.ranks));
  }

  /** Replaces the rank names and mapping of one game. */
  saveRanks(
    guildId: string,
    gameVersion: GameVersion,
    mappings: RankMapping[],
  ): Observable<GuildRank[]> {
    return this.http
      .put<{ ranks: GuildRank[] }>(
        `${this.apiBase}/guilds/${guildId}/rank-mappings`,
        { game_version: gameVersion, mappings },
        { withCredentials: true },
      )
      .pipe(map((res) => res.ranks));
  }

  rejectApplicant(guildId: string, userId: string): Observable<void> {
    return this.http.delete<void>(`${this.apiBase}/guilds/${guildId}/members/${userId}`, {
      withCredentials: true,
    });
  }

  promoteMember(
    guildId: string,
    userId: string,
    role: 'raider' | 'officer',
  ): Observable<GuildMember> {
    return this.http
      .patch<{ member: GuildMember }>(
        `${this.apiBase}/guilds/${guildId}/members/${userId}`,
        { role },
        { withCredentials: true },
      )
      .pipe(map((res) => res.member));
  }

  discordLink(guildId: string): Observable<DiscordLink> {
    return this.http.get<DiscordLink>(`${this.apiBase}/guilds/${guildId}/discord`, {
      withCredentials: true,
    });
  }

  /** Discord's page for adding the bot to a server; the server picked there gets linked. */
  discordInstallUrl(guildId: string): Observable<string> {
    return this.http
      .post<{ url: string }>(
        `${this.apiBase}/guilds/${guildId}/discord/install-url`,
        {},
        { withCredentials: true },
      )
      .pipe(map((res) => res.url));
  }

  completeDiscordInstall(payload: {
    state: string;
    code?: string;
    error?: string;
  }): Observable<DiscordInstallResult> {
    return this.http.post<DiscordInstallResult>(
      `${this.apiBase}/discord/install/callback`,
      payload,
      { withCredentials: true },
    );
  }

  resyncDiscord(guildId: string): Observable<void> {
    return this.http.post<void>(
      `${this.apiBase}/guilds/${guildId}/discord/resync`,
      {},
      { withCredentials: true },
    );
  }

  unlinkDiscord(guildId: string): Observable<void> {
    return this.http.delete<void>(`${this.apiBase}/guilds/${guildId}/discord`, {
      withCredentials: true,
    });
  }

  /** Sets the guild's Warcraft Logs link; an empty link clears it. */
  setWarcraftLogsLink(guildId: string, url: string): Observable<Guild> {
    return this.http
      .patch<GuildResponse>(
        `${this.apiBase}/guilds/${guildId}`,
        { warcraftlogs_url: url },
        { withCredentials: true },
      )
      .pipe(map((res) => res.guild));
  }
}
