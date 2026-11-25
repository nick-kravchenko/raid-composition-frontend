import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom, forkJoin, of, switchMap } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { RAID_SIZES, guildGames } from '../game-data';
import { Composition, GameVersion, Guild } from '../guild.models';
import { GuildService } from '../guild.service';
import { PageHeaderComponent } from '../shared/page-header.component';
import { CompositionService } from './composition.service';

@Component({
  selector: 'rc-composition-list',
  imports: [PageHeaderComponent, RouterLink],
  template: `
    <div class="compositions-page">
      @if (unauthenticated()) {
        <p>Please sign in to view compositions.</p>
      } @else if (loadError()) {
        <p class="rc-notice rc-notice--error">{{ loadError() }}</p>
      } @else if (guild(); as g) {
        <rc-page-header heading="Compositions" [crumbs]="crumbs()" [accent]="g.faction">
          @if (versions().length > 1) {
            <div actions class="rc-tabs" role="tablist" aria-label="Game version">
              @for (version of versions(); track version.value) {
                <button
                  type="button"
                  role="tab"
                  [attr.aria-selected]="gameVersion() === version.value"
                  (click)="gameVersion.set(version.value)"
                >
                  {{ version.label }}
                </button>
              }
            </div>
          }
        </rc-page-header>

        @if (actionError()) {
          <p class="rc-notice rc-notice--error" role="alert">{{ actionError() }}</p>
        }

        @if (canEdit()) {
          <form class="rc-panel compositions-create" (submit)="$event.preventDefault(); onCreate()">
            <input
              type="text"
              placeholder="Composition name"
              maxlength="100"
              aria-label="Composition name"
              [value]="name()"
              (input)="name.set($any($event.target).value)"
            />
            <select
              aria-label="Raid size"
              [value]="raidSize()"
              (change)="raidSize.set(+$any($event.target).value)"
            >
              @for (size of sizes; track size) {
                <option [value]="size" [selected]="size === raidSize()">{{ size }} man</option>
              }
            </select>
            <button class="btn btn-cta" type="submit" [disabled]="creating() || !name().trim()">
              Create
            </button>
          </form>
        }

        @if (visible().length === 0) {
          <p class="rc-muted">No compositions yet.</p>
        } @else {
          <ul class="compositions-list">
            @for (composition of visible(); track composition.id) {
              <li>
                <a [routerLink]="['/guilds', guildId, 'compositions', composition.id]">
                  <span class="compositions-name">{{ composition.name }}</span>
                  <span class="rc-muted">
                    {{ composition.raid_size }} man &middot; {{ composition.raids.length }}
                    {{ composition.raids.length === 1 ? 'raid' : 'raids' }}
                  </span>
                </a>
                <a
                  class="btn btn-ghost btn--sm"
                  [routerLink]="['/guilds', guildId, 'compositions', composition.id, 'assignments']"
                  >Assignments</a
                >
                @if (canEdit()) {
                  <button
                    class="btn btn-ghost btn--sm"
                    type="button"
                    (click)="onDelete(composition)"
                  >
                    Delete
                  </button>
                }
              </li>
            }
          </ul>
        }
      }
    </div>
  `,
  styles: `
    .compositions-page {
      display: grid;
      gap: 14px;
    }
    .compositions-create {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 130px auto;
      gap: 10px;
    }
    @media (max-width: 560px) {
      .compositions-create {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .compositions-list {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
      gap: 12px;
      list-style: none;
    }
    .compositions-list li {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 14px 16px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 8px;
      background: var(--panel);
      backdrop-filter: blur(14px);
    }
    .compositions-list li:hover {
      background: rgba(48, 54, 61, 0.92);
    }
    .compositions-list a:first-child {
      display: grid;
      flex: 1;
      gap: 2px;
      min-width: 0;
      text-decoration: none;
    }
    .compositions-name {
      color: var(--text-primary);
      font-weight: var(--fw-bold);
      overflow-wrap: anywhere;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompositionListComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly guildService = inject(GuildService);
  private readonly compositionService = inject(CompositionService);
  private readonly router = inject(Router);

  readonly guildId = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';
  readonly sizes = RAID_SIZES;

  readonly guild = signal<Guild | null>(null);
  readonly crumbs = computed(() => [
    { label: 'Guilds', link: ['/guilds'] },
    { label: this.guild()?.name ?? 'Guild', link: ['/guilds', this.guildId] },
  ]);
  readonly versions = computed(() => guildGames(this.guild()));
  readonly compositions = signal<Composition[]>([]);
  readonly gameVersion = signal<GameVersion>('classicann');
  readonly unauthenticated = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly name = signal('');
  readonly raidSize = signal(25);
  readonly creating = signal(false);

  readonly canEdit = computed(() => {
    const role = this.guild()?.membership_role;
    return role === 'admin' || role === 'officer';
  });
  readonly visible = computed(() =>
    this.compositions().filter(
      (c) => this.versions().length === 1 || c.game_version === this.gameVersion(),
    ),
  );

  async ngOnInit(): Promise<void> {
    if (this.authService.currentUser() === null) {
      this.unauthenticated.set(true);
      return;
    }
    try {
      const { guild, compositions } = await firstValueFrom(
        this.guildService.getGuild(this.guildId).pipe(
          switchMap((guild) =>
            guild.membership_role === 'applicant'
              ? of({ guild, compositions: [] as Composition[] })
              : forkJoin({
                  guild: of(guild),
                  compositions: this.compositionService.list(this.guildId),
                }),
          ),
        ),
      );
      if (guild.membership_role === 'applicant') {
        this.loadError.set('Compositions become available once a guild admin approves you.');
        return;
      }
      this.guild.set(guild);
      this.compositions.set(compositions);
      // New compositions must be for a game this guild plays, or they would have no characters.
      if (!this.versions().some((version) => version.value === this.gameVersion()))
        this.gameVersion.set(this.versions()[0].value);
      // Open a game that has compositions.
      if (this.versions().length > 1 && compositions.length > 0 && this.visible().length === 0)
        this.gameVersion.set(compositions[0].game_version);
    } catch {
      this.loadError.set('Failed to load compositions. Please try again.');
    }
  }

  async onCreate(): Promise<void> {
    const name = this.name().trim();
    if (!name || this.creating()) return;
    this.creating.set(true);
    this.actionError.set(null);
    try {
      const created = await firstValueFrom(
        this.compositionService.create(this.guildId, {
          game_version: this.gameVersion(),
          name,
          raid_size: this.raidSize(),
        }),
      );
      await this.router.navigate(['/guilds', this.guildId, 'compositions', created.id]);
    } catch {
      this.actionError.set('Failed to create composition. Please try again.');
    } finally {
      this.creating.set(false);
    }
  }

  async onDelete(composition: Composition): Promise<void> {
    if (!window.confirm(`Delete "${composition.name}"?`)) return;
    this.actionError.set(null);
    try {
      await firstValueFrom(this.compositionService.delete(this.guildId, composition.id));
      this.compositions.update((list) => list.filter((c) => c.id !== composition.id));
    } catch {
      this.actionError.set('Failed to delete composition. Please try again.');
    }
  }
}
