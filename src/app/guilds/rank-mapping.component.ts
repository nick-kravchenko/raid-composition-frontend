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

import { CharacterRank, GameVersion, GuildRank, RankMapping } from '../guild.models';
import { GuildService } from '../guild.service';

interface RankEdit {
  name: string;
  rank: CharacterRank | '';
}

/** Leaders name in-game ranks and choose which count as mains. Manual overrides are unaffected. */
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
            <div class="row">
              <input
                type="text"
                maxlength="30"
                autocomplete="off"
                [attr.aria-label]="'Name of rank ' + (row.guild_rank + 1)"
                [placeholder]="'Rank ' + (row.guild_rank + 1)"
                [value]="value(row).name"
                [disabled]="saving()"
                (input)="edit(row, { name: $any($event.target).value })"
              />
              <span class="rc-badge" title="Characters with this rank">{{
                row.character_count
              }}</span>
              <select
                [attr.aria-label]="'Main or alt for rank ' + (row.guild_rank + 1)"
                [disabled]="saving()"
                (change)="edit(row, { rank: $any($event.target).value })"
              >
                <option value="" [selected]="value(row).rank === ''">Not set (alt)</option>
                <option value="main" [selected]="value(row).rank === 'main'">Main</option>
                <option value="alt" [selected]="value(row).rank === 'alt'">Alt</option>
              </select>
            </div>
          }
          @if (saveError()) {
            <p class="rc-notice rc-notice--error" role="alert">
              Failed to save the ranks. Please try again.
            </p>
          }
          <div class="actions">
            <button class="btn btn-primary btn--sm" type="submit" [disabled]="saving() || !dirty()">
              {{ saving() ? 'Saving…' : 'Save ranks' }}
            </button>
            <span class="rc-muted" role="status">{{ saved() && !dirty() ? 'Saved' : '' }}</span>
          </div>
        </form>
        <p class="rc-muted">
          Battle.net does not share rank names, so enter them once. Characters set to Main or Alt by
          hand keep that choice.
        </p>
      }
    </section>
  `,
  styles: `
    .rc-panel,
    form {
      display: grid;
      gap: 12px;
    }
    .row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 46px 122px;
      align-items: center;
      gap: 8px;
    }
    .rc-badge {
      justify-content: center;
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
  /** Unsaved input, keyed by game and rank. */
  private readonly edits = signal<Record<string, Partial<RankEdit>>>({});
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly saved = signal(false);
  readonly loadError = signal(false);
  readonly saveError = signal(false);

  readonly rows = computed(() =>
    this.ranks().filter((rank) => rank.game_version === this.gameVersion()),
  );
  readonly dirty = computed(() =>
    this.rows().some((row) => {
      const { name, rank } = this.value(row);
      return name.trim() !== (row.guild_rank_name ?? '') || rank !== (row.character_rank ?? '');
    }),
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

  value(row: GuildRank): RankEdit {
    return {
      name: row.guild_rank_name ?? '',
      rank: row.character_rank ?? '',
      ...this.edits()[this.key(row)],
    };
  }

  edit(row: GuildRank, change: Partial<RankEdit>): void {
    this.saved.set(false);
    const key = this.key(row);
    this.edits.update((edits) => ({ ...edits, [key]: { ...edits[key], ...change } }));
  }

  async save(): Promise<void> {
    if (this.saving() || !this.dirty()) return;
    const game = this.gameVersion();
    const mappings = this.rows().map((row): RankMapping => {
      const { name, rank } = this.value(row);
      return {
        guild_rank: row.guild_rank,
        character_rank: rank || null,
        name: name.trim() || null,
      };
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
