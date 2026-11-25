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
import { TitleCasePipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';

import { CHARACTER_ROLES, findClass } from '../game-data';
import { Character, CharacterPreferences, CharacterRank, CharacterRole } from '../guild.models';
import { GuildService } from '../guild.service';

/** Edits preferences only; Battle.net owns identity and guild membership. */
@Component({
  selector: 'rc-character-form',
  imports: [TitleCasePipe],
  template: `
    <form (submit)="$event.preventDefault(); onSubmit()">
      <p>
        <strong>{{ character().name }}</strong>
        <span class="rc-muted">
          {{ character().class | titlecase }} · {{ character().race }}
          @if (character().server) {
            · {{ character().server! | titlecase }}
          }
          @for (tree of character().talents ?? []; track tree.name) {
            · {{ tree.name }} {{ tree.points }}
          }
        </span>
      </p>

      @if (error()) {
        <p class="rc-notice rc-notice--error" role="alert">{{ error() }}</p>
      }

      <div class="fields">
        <label>
          Spec
          <select [value]="spec()" (change)="onSpecChange($any($event.target).value)">
            <option value="" [selected]="!spec()">{{ automaticLabel() }}</option>
            @for (option of specNames(); track option) {
              <option [value]="option" [selected]="option === spec()">{{ option }}</option>
            }
          </select>
        </label>
        <label>
          Role
          <select
            [value]="role()"
            [disabled]="automatic()"
            (change)="role.set($any($event.target).value)"
          >
            @for (option of roles; track option.value) {
              <option [value]="option.value" [selected]="option.value === role()">
                {{ option.label }}
              </option>
            }
          </select>
        </label>
        <label>
          Main / alt
          <select [value]="rank()" (change)="rank.set($any($event.target).value)">
            <option value="auto" [selected]="rank() === 'auto'">
              Automatic ({{ character().automatic_rank ?? 'alt' | titlecase }})
            </option>
            <option value="main" [selected]="rank() === 'main'">Main</option>
            <option value="alt" [selected]="rank() === 'alt'">Alt</option>
          </select>
        </label>
        @if (!character().user_id) {
          <label>
            Player name (until bound)
            <input
              type="text"
              autocomplete="off"
              [value]="playerName()"
              (input)="playerName.set($any($event.target).value)"
            />
          </label>
        }
      </div>

      <div class="actions">
        <button class="btn btn-cta" type="submit" [disabled]="saving()">
          {{ saving() ? 'Saving…' : 'Save' }}
        </button>
        <button class="btn btn-ghost" type="button" (click)="cancelled.emit()">Cancel</button>
      </div>
    </form>
  `,
  styles: `
    form {
      display: grid;
      gap: 12px;
      padding: 14px;
      border: 1px solid rgba(247, 184, 1, 0.45);
      border-radius: 6px;
      background: rgba(0, 0, 0, 0.3);
    }
    .fields {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr));
      gap: 12px;
    }
    label {
      display: grid;
      gap: 4px;
      color: var(--text-secondary);
      font-size: var(--text-sm);
    }
    .actions {
      display: flex;
      gap: 8px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CharacterFormComponent implements OnInit {
  private readonly guildService = inject(GuildService);

  readonly character = input.required<Character>();
  readonly saved = output<Character>();
  readonly cancelled = output<void>();

  readonly roles = [{ value: 'unknown' as const, label: 'Automatic' }, ...CHARACTER_ROLES];

  /** Nothing chosen: spec and role follow the talents imported from Battle.net. */
  readonly automatic = computed(() => !this.spec());
  readonly automaticLabel = computed(() => {
    const spec = this.character().talent_spec;
    return spec ? `Automatic (${spec})` : 'Automatic (no talents yet)';
  });

  readonly spec = signal('');
  readonly role = signal<CharacterRole>('unknown');
  readonly rank = signal<CharacterRank | 'auto'>('auto');
  readonly playerName = signal('');
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly specNames = computed(() => [
    ...new Set(findClass(this.character().class)?.specs.map((option) => option.spec) ?? []),
  ]);

  ngOnInit(): void {
    const character = this.character();
    const manual = character.spec_manual ?? (!!character.spec || character.role !== 'unknown');
    this.spec.set(manual ? character.spec : '');
    this.role.set(manual ? character.role : 'unknown');
    this.rank.set(character.rank_override ?? 'auto');
    this.playerName.set(character.player_name ?? '');
  }

  onSpecChange(spec: string): void {
    this.spec.set(spec);
    const option = findClass(this.character().class)?.specs.find((s) => s.spec === spec);
    if (option) this.role.set(option.role);
    else this.role.set('unknown');
  }

  async onSubmit(): Promise<void> {
    if (this.saving()) return;
    const payload: CharacterPreferences = {
      spec: this.spec(),
      role: this.role(),
      rank: this.rank(),
      player_name: this.playerName().trim() || null,
    };
    this.saving.set(true);
    this.error.set(null);
    try {
      const saved = await firstValueFrom(
        this.guildService.updateCharacter(this.character().id, payload),
      );
      this.saved.emit(saved);
    } catch {
      this.error.set('Failed to save the character. Please try again.');
    } finally {
      this.saving.set(false);
    }
  }
}
