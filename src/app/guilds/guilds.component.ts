import { TitleCasePipe, UpperCasePipe, isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  PLATFORM_ID,
  effect,
  inject,
  signal,
  untracked,
  ChangeDetectionStrategy,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { GuildService } from '../guild.service';
import { Guild } from '../guild.models';
import {
  BattleNetService,
  GuildDiscovery,
  GuildSuggestion,
  activeSync,
  battleNetError,
  gameLabel,
  realmLabel,
} from '../battlenet.service';
import { ImportStatusComponent } from '../shared/import-status.component';
import { PageHeaderComponent } from '../shared/page-header.component';
@Component({
  selector: 'rc-guilds',
  imports: [RouterLink, TitleCasePipe, UpperCasePipe, ImportStatusComponent, PageHeaderComponent],
  templateUrl: './guilds.component.html',
  styleUrl: './guilds.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuildsComponent {
  private readonly guildService = inject(GuildService);
  private readonly auth = inject(AuthService);
  private readonly battleNet = inject(BattleNetService);
  private readonly platform = inject(PLATFORM_ID);
  readonly authState = this.auth.state;
  readonly currentUser = this.auth.currentUser;
  readonly guilds = signal<Guild[]>([]);
  readonly discovery = signal<GuildDiscovery | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly pending = signal(false);
  readonly importing = signal<string | null>(null);
  readonly feedback = signal('');
  readonly gameLabel = gameLabel;
  readonly realmLabel = realmLabel;
  readonly active = activeSync;
  private generation = 0;
  private request = 0;
  private polls = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.generation++;
      clearTimeout(this.timer);
    });
    effect(() => {
      const id = this.currentUser()?.id;
      untracked(() => {
        this.generation++;
        clearTimeout(this.timer);
        this.polls = 0;
        this.guilds.set([]);
        this.discovery.set(null);
        this.error.set('');
        this.feedback.set('');
        this.importing.set(null);
        this.pending.set(false);
        if (id) void this.load(this.generation);
      });
    });
  }
  async reload(): Promise<void> {
    clearTimeout(this.timer);
    this.polls = 0;
    await this.load(this.generation);
  }
  private async load(generation: number): Promise<void> {
    clearTimeout(this.timer);
    const request = ++this.request;
    this.loading.set(true);
    const [guilds, discovery] = await Promise.allSettled([
      firstValueFrom(this.guildService.listGuilds()),
      firstValueFrom(this.battleNet.discovery()),
    ]);
    if (generation !== this.generation || request !== this.request) return;
    if (guilds.status === 'fulfilled') this.guilds.set(guilds.value);
    if (discovery.status === 'fulfilled') {
      this.discovery.set(discovery.value);
      this.error.set('');
      if (
        isPlatformBrowser(this.platform) &&
        (activeSync(discovery.value.connection.imports) ||
          discovery.value.suggestions.some(
            (s) => s.existing_guild_id && !this.hasGuild(s.existing_guild_id),
          )) &&
        this.polls++ < 60
      )
        this.timer = setTimeout(() => void this.load(generation), 5000);
    } else this.error.set(battleNetError(discovery.reason));
    if (guilds.status === 'rejected')
      this.error.set('Unable to load your guild list. Please try again.');
    this.loading.set(false);
  }
  async refresh(): Promise<void> {
    if (this.pending() || this.loading()) return;
    this.pending.set(true);
    this.error.set('');
    const generation = this.generation;
    clearTimeout(this.timer);
    this.request++;
    try {
      await firstValueFrom(this.battleNet.refreshDiscovery());
      if (generation === this.generation) await this.reload();
    } catch (error) {
      if (generation === this.generation) this.error.set(battleNetError(error));
    } finally {
      if (generation === this.generation) this.pending.set(false);
    }
  }
  hasGuild(id: string): boolean {
    return this.guilds().some((g) => g.id === id);
  }
  async importGuild(suggestion: GuildSuggestion): Promise<void> {
    if (!suggestion.eligible || suggestion.existing_guild_id || this.importing()) return;
    this.importing.set(suggestion.id);
    this.error.set('');
    const generation = this.generation;
    try {
      const result = await firstValueFrom(this.battleNet.importGuild(suggestion.id));
      if (generation !== this.generation) return;
      this.feedback.set(
        `Imported ${suggestion.guild_name}: ${result.imported_count} roster characters.` +
          (result.failed_count
            ? ` ${result.failed_count} skipped because they conflict with existing records.`
            : ''),
      );
      await this.reload();
    } catch (error) {
      if (generation === this.generation) this.error.set(battleNetError(error));
    } finally {
      if (generation === this.generation) this.importing.set(null);
    }
  }
}
