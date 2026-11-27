import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { RAID_SIZES } from '../game-data';
import { Composition, GameVersion } from '../guild.models';
import { GuildContext } from '../guilds/guild-context';
import { ConfirmOverlayComponent } from '../shared/confirm-overlay.component';
import { PageHeaderComponent } from '../shared/page-header.component';
import { CompositionService } from './composition.service';

@Component({
  selector: 'rc-composition-list',
  imports: [ConfirmOverlayComponent, PageHeaderComponent, RouterLink],
  template: `
    <div class="compositions-page" [class.compositions-page--confirming]="deleting() !== null">
      @if (canEdit() && section === 'compositions') {
        <rc-confirm-overlay
          [question]="'Are you sure you want to delete ' + deleteName() + '?'"
          confirmLabel="Yes, delete it"
          [open]="deleting() !== null"
          (confirmed)="confirmDelete()"
          (cancelled)="deleting.set(null)"
        />
      }
      <rc-page-header [heading]="section === 'compositions' ? 'Compositions' : 'Assignments'">
        @if (canEdit() && section === 'compositions' && loaded()) {
          <form actions class="compositions-create" (submit)="$event.preventDefault(); onCreate()">
            <input
              type="text"
              placeholder="New composition name"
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
      @if (loadError()) {
        <p class="rc-notice rc-notice--error">{{ loadError() }}</p>
      } @else if (loaded()) {
        @if (actionError()) {
          <p class="rc-notice rc-notice--error" role="alert">{{ actionError() }}</p>
        }

        @if (visible().length === 0) {
          <p class="rc-muted">No compositions yet.</p>
        } @else {
          <ul class="compositions-list">
            @for (composition of visible(); track composition.id) {
              <li>
                <a [routerLink]="['/guilds', guildCode, section, composition.number]">
                  <span class="compositions-name">{{ composition.name }}</span>
                  <span class="rc-muted">
                    {{ composition.raid_size }} man &middot; {{ composition.raids.length }}
                    {{ composition.raids.length === 1 ? 'raid' : 'raids' }}
                  </span>
                </a>
                @if (canEdit() && section === 'compositions') {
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
      } @else {
        <p class="rc-muted">Loading&hellip;</p>
      }
    </div>
  `,
  styles: `
    .compositions-page {
      position: relative;
      transition: min-height 0.2s;
    }
    /* Room for the question when the list is short. */
    .compositions-page--confirming {
      min-height: 220px;
    }
    .compositions-page {
      display: grid;
      gap: 14px;
    }
    .compositions-create {
      display: grid;
      grid-template-columns: minmax(0, 220px) 110px auto;
      gap: 8px;
    }
    @media (max-width: 560px) {
      .compositions-create {
        grid-template-columns: minmax(0, 1fr) 100px auto;
        width: 100%;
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
      padding: 10px 14px;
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
/** The guild page's Compositions tab. */
export class CompositionListComponent implements OnInit {
  private readonly context = inject(GuildContext);
  private readonly compositionService = inject(CompositionService);
  private readonly router = inject(Router);

  /**
   * The same list serves two pages: Compositions opens the editor and creates or deletes them,
   * Assignments only opens each composition's assignments.
   */
  readonly section: 'compositions' | 'assignments' =
    inject(ActivatedRoute).snapshot.data['section'] ?? 'compositions';
  readonly guildId = this.context.id;
  readonly guildCode = this.context.guild()?.code ?? '';
  readonly sizes = RAID_SIZES;

  readonly versions = this.context.gameVersions;
  readonly compositions = signal<Composition[]>([]);
  readonly loaded = signal(false);
  readonly gameVersion = signal<GameVersion>('classicann');
  readonly loadError = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly name = signal('');
  readonly raidSize = signal(25);
  readonly creating = signal(false);
  readonly deleting = signal<Composition | null>(null);
  readonly deleteName = signal('');

  readonly canEdit = this.context.isLeader;
  readonly visible = computed(() =>
    this.compositions().filter(
      (c) => this.versions().length === 1 || c.game_version === this.gameVersion(),
    ),
  );

  async ngOnInit(): Promise<void> {
    // New compositions must be for a game this guild plays, or they would have no characters.
    if (!this.versions().some((version) => version.value === this.gameVersion()))
      this.gameVersion.set(this.versions()[0].value);
    try {
      const compositions = await firstValueFrom(this.compositionService.list(this.guildId));
      this.compositions.set(compositions);
      this.loaded.set(true);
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
      await this.router.navigate(['/guilds', this.guildCode, 'compositions', created.number]);
    } catch {
      this.actionError.set('Failed to create composition. Please try again.');
    } finally {
      this.creating.set(false);
    }
  }

  /** Asks before deleting; the question keeps the name while it fades out. */
  onDelete(composition: Composition): void {
    this.deleteName.set(composition.name);
    this.deleting.set(composition);
  }

  async confirmDelete(): Promise<void> {
    const composition = this.deleting();
    this.deleting.set(null);
    if (!composition) return;
    this.actionError.set(null);
    try {
      await firstValueFrom(this.compositionService.delete(this.guildId, composition.id));
      this.compositions.update((list) => list.filter((c) => c.id !== composition.id));
    } catch {
      this.actionError.set('Failed to delete composition. Please try again.');
    }
  }
}
