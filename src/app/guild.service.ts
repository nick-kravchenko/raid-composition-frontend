import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { API_BASE } from './app.tokens';
import {
  Character,
  CharacterPreferences,
  CharacterRank,
  GameVersion,
  GuildRank,
  CharactersResponse,
  Guild,
  GuildInvite,
  GuildInviteResponse,
  GuildMember,
  GuildMembersResponse,
  GuildResponse,
  GuildsResponse,
} from './guild.models';

@Injectable({ providedIn: 'root' })
export class GuildService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = inject(API_BASE);

  listGuilds(): Observable<Guild[]> {
    return this.http
      .get<GuildsResponse>(`${this.apiBase}/guilds`, { withCredentials: true })
      .pipe(map((res) => res.guilds));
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

  /** Replaces the mapping of one game. */
  saveRanks(
    guildId: string,
    gameVersion: GameVersion,
    mappings: { guild_rank: number; character_rank: CharacterRank }[],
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

  createInvite(guildId: string): Observable<GuildInvite> {
    return this.http
      .post<GuildInviteResponse>(`${this.apiBase}/guilds/${guildId}/invites`, {}, { withCredentials: true })
      .pipe(map((res) => res.invite));
  }

  acceptInvite(code: string): Observable<Guild> {
    return this.http
      .post<GuildResponse>(`${this.apiBase}/guild-invites/${code}/accept`, {}, { withCredentials: true })
      .pipe(map((res) => res.guild));
  }

  promoteMember(guildId: string, userId: string, role: 'raider' | 'officer'): Observable<GuildMember> {
    return this.http
      .patch<{ member: GuildMember }>(
        `${this.apiBase}/guilds/${guildId}/members/${userId}`,
        { role },
        { withCredentials: true },
      )
      .pipe(map((res) => res.member));
  }
}
