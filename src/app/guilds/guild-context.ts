import { Injectable, computed, signal } from '@angular/core';

import { guildGames } from '../game-data';
import { Guild } from '../guild.models';

/**
 * The guild the guild page shows, shared with its tabs. Provided by the guild page, so each visit
 * gets its own. Tabs are only shown while a guild is loaded, so they may read it as present.
 */
@Injectable()
export class GuildContext {
  private readonly current = signal<Guild | null>(null);
  readonly guild = this.current.asReadonly();
  readonly error = signal<string | null>(null);

  readonly role = computed(() => this.current()?.membership_role ?? null);
  readonly isAdmin = computed(() => this.role() === 'admin');
  readonly isLeader = computed(() => this.role() === 'admin' || this.role() === 'officer');
  readonly isApplicant = computed(() => this.role() === 'applicant');
  /** More than one only for older guilds that hold characters of both games. */
  readonly gameVersions = computed(() => guildGames(this.current()));

  /** The loaded guild's id; only valid inside a tab. */
  get id(): string {
    return this.current()?.id ?? '';
  }

  set(guild: Guild | null): void {
    this.current.set(guild);
    this.error.set(null);
  }

  /** Drops the guild, which closes the tabs, and explains why. */
  fail(message: string): void {
    this.current.set(null);
    this.error.set(message);
  }
}
