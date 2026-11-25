import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { CharacterRank, GameVersion, GuildRank } from '../guild.models';
import { GuildService } from '../guild.service';

/** Leaders choose which in-game ranks count as mains. Manual overrides are unaffected. */
@Component({
  selector: 'rc-rank-mapping',
  template: `
    <section class="rc-panel" aria-labelledby="ranks-title">
      <h2 id="ranks-title" class="rc-heading">Main / alt by in-game rank</h2>
      @if (loadError()) {
        <div class="rc-notice rc-notice--error rc-bar">
          <p role="alert">Failed to load the in-game ranks.</p>
          <button class="btn btn-ghost btn--sm" type="button" (click)="load()">Try again</button>
        </div>
      } @else if (rows().length === 0) {
        <p class="rc-muted">
          {{ loading() ? 'Loading ranks…' : 'No in-game ranks for this game yet.' }}
        </p>
      } @else {
        <form (submit)="$event.preventDefault(); save()">
          @for (row of rows(); track row.guild_rank) {
            <label>
              <span class="rank">
                <strong>{{ row.guild_rank_name || 'Rank ' + (row.guild_rank + 1) }}</strong>
                <span class="rc-muted">
                  {{ row.character_count }}
                  @if (row.examples.length > 0) {
                    · {{ row.examples.join(', ') }}{{ row.character_count > 3 ? '…' : '' }}
                  }
                </span>
              </span>
              <select
                [value]="choice(row)"
                [disabled]="saving()"
                (change)="choose(row, $any($event.target).value)"
              >
                <option value="" [selected]="choice(row) === ''">Not set (alt)</option>
                <option value="main" [selected]="choice(row) === 'main'">Main</option>
                <option value="alt" [selected]="choice(row) === 'alt'">Alt</option>
              </select>
            </label>
          }
          @if (saveError()) {
            <p class="rc-notice rc-notice--error" role="alert">
              Failed to save the mapping. Please try again.
            </p>
          }
          <div class="actions">
            <button class="btn btn-primary btn--sm" type="submit" [disabled]="saving() || !dirty()">
              {{ saving() ? 'Saving…' : 'Save mapping' }}
            </button>
            <span class="rc-muted" role="status">{{ saved() && !dirty() ? 'Saved' : '' }}</span>
          </div>
        </form>
        <p class="rc-muted">Characters set to Main or Alt by hand keep that choice.</p>
      }
    </section>
  `,
  styles: `
    .rc-panel,
    form {
      display: grid;
      gap: 12px;
    }
    label {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 128px;
      align-items: center;
      gap: 10px;
    }
    .rank {
      display: grid;
      min-width: 0;
    }
    .rank .rc-muted {
      overflow: hidden;
      font-size: var(--text-xs);
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .actions {
      display: flex;
      align-items: center;
      gap: 10px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RankMappingComponent implements OnInit {
  private readonly guildService = inject(GuildService);

  readonly guildId = input.required<string>();
  readonly gameVersion = input.required<GameVersion>();
  readonly changed = output<void>();

  private readonly ranks = signal<GuildRank[]>([]);
  /** Unsaved choices, keyed by game and rank. */
  private readonly edits = signal<Record<string, CharacterRank | ''>>({});
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly saved = signal(false);
  readonly loadError = signal(false);
  readonly saveError = signal(false);

  readonly rows = computed(() =>
    this.ranks().filter((rank) => rank.game_version === this.gameVersion()),
  );
  readonly dirty = computed(() =>
    this.rows().some((row) => this.choice(row) !== (row.character_rank ?? '')),
  );

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(false);
    try {
      this.ranks.set(await firstValueFrom(this.guildService.listRanks(this.guildId())));
    } catch {
      this.loadError.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  choice(row: GuildRank): CharacterRank | '' {
    return this.edits()[this.key(row)] ?? row.character_rank ?? '';
  }

  choose(row: GuildRank, value: CharacterRank | ''): void {
    this.saved.set(false);
    this.edits.update((edits) => ({ ...edits, [this.key(row)]: value }));
  }

  async save(): Promise<void> {
    if (this.saving() || !this.dirty()) return;
    const game = this.gameVersion();
    const mappings = this.rows().flatMap((row) => {
      const rank = this.choice(row);
      return rank ? [{ guild_rank: row.guild_rank, character_rank: rank }] : [];
    });
    this.saving.set(true);
    this.saveError.set(false);
    try {
      this.ranks.set(
        await firstValueFrom(this.guildService.saveRanks(this.guildId(), game, mappings)),
      );
      this.edits.update((edits) =>
        Object.fromEntries(Object.entries(edits).filter(([key]) => !key.startsWith(`${game}:`))),
      );
      this.saved.set(true);
      this.changed.emit();
    } catch {
      this.saveError.set(true);
    } finally {
      this.saving.set(false);
    }
  }

  private key(row: GuildRank): string {
    return `${row.game_version}:${row.guild_rank}`;
  }
}
