import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { Guild } from '../guild.models';
import { GuildService } from '../guild.service';

/**
 * The guild the app shows. It is kept with the account, so every device opens the same one, and
 * follows whichever guild a page or link opens.
 */
@Injectable({ providedIn: 'root' })
export class GuildSelectionService {
  private readonly auth = inject(AuthService);
  private readonly guildService = inject(GuildService);

  /** Guilds the signed-in user belongs to, for the header switcher. */
  readonly guilds = signal<Guild[]>([]);
  private readonly selected = signal<string | null>(null);
  readonly code = this.selected.asReadonly();
  readonly current = computed(
    () => this.guilds().find((guild) => guild.code === this.selected()) ?? null,
  );

  constructor() {
    effect(() => {
      const user = this.auth.currentUser();
      untracked(() => {
        this.selected.set(user?.selected_guild?.code ?? null);
        if (user) void this.refresh();
        else this.guilds.set([]);
      });
    });
  }

  /** Reloads the guild list, e.g. after importing one. */
  async refresh(): Promise<void> {
    try {
      this.guilds.set(await firstValueFrom(this.guildService.listGuilds()));
    } catch {
      // The switcher keeps the last list; pages report their own errors.
    }
  }

  /** Shows this guild from now on, on every device. */
  async select(guild: Guild): Promise<void> {
    if (!this.guilds().some((known) => known.code === guild.code))
      this.guilds.update((list) => [...list, guild]);
    if (this.selected() === guild.code) return;
    this.selected.set(guild.code);
    try {
      await firstValueFrom(this.guildService.selectGuild(guild.id));
    } catch {
      // Still shown here; the next visit opens the previously saved guild.
    }
  }
}
