import { HttpErrorResponse } from '@angular/common/http';
import { TitleCasePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { CHARACTER_ROLES, findClass, specIcon } from '../game-data';
import { Character, CharacterRole, GameVersion } from '../guild.models';
import { GuildService } from '../guild.service';
import { PageHeaderComponent } from '../shared/page-header.component';
import { CharacterFormComponent } from './character-form.component';
import { GuildContext } from './guild-context';
import { discordName } from '../shared/discord-name';

/** A guild's roster by class; members, roster sync and ranks live on the settings page. */
@Component({
  selector: 'rc-guild-characters',
  imports: [RouterLink, TitleCasePipe, CharacterFormComponent, PageHeaderComponent],
  templateUrl: './guild-characters.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './guild-characters.component.scss',
})
export class GuildCharactersComponent implements OnInit {
  private readonly guildService = inject(GuildService);
  private readonly context = inject(GuildContext);
  private generation = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.generation++);
  }

  readonly guild = this.context.guild;
  characters = signal<Character[]>([]);
  readonly gameVersions = this.context.gameVersions;
  gameVersion = signal<GameVersion>('classicann');
  actionError = signal<string | null>(null);
  showCharacterForm = signal(false);
  editingCharacter = signal<Character | null>(null);
  releasingCharacterId = signal<string | null>(null);
  search = signal('');
  roleFilter = signal<CharacterRole | null>(null);

  private readonly versionCharacters = computed(() =>
    this.characters().filter((c) => c.game_version === this.gameVersion()),
  );
  roleCounts = computed(() =>
    [...CHARACTER_ROLES, { value: 'unknown' as const, label: 'No role' }]
      .map(({ value, label }) => ({
        value,
        label,
        count: this.versionCharacters().filter((c) => c.role === value).length,
      }))
      .filter((item) => item.count > 0),
  );

  groupedByClass = computed(() => {
    const term = this.search().trim().toLowerCase();
    const map = new Map<string, Character[]>();
    for (const c of this.versionCharacters()) {
      if (this.roleFilter() && c.role !== this.roleFilter()) continue;
      const text = `${c.name} ${c.spec} ${this.characterPlayer(c) ?? ''}`.toLowerCase();
      if (term && !text.includes(term)) continue;
      const key = c.class;
      const group = map.get(key) ?? [];
      group.push(c);
      map.set(key, group);
    }
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([className, chars]) => ({
        className,
        characters: [...chars].sort(
          (a, b) => a.spec.localeCompare(b.spec) || a.name.localeCompare(b.name),
        ),
      }));
  });

  async ngOnInit(): Promise<void> {
    const generation = ++this.generation;
    try {
      // The guild page shows this page only to members past the applicant stage.
      const characters = await firstValueFrom(this.guildService.listCharacters(this.context.id));
      if (generation !== this.generation) return;
      this.characters.set(characters);
      // Open a game this guild plays, preferably one with characters.
      const [first] = this.gameVersions();
      if (!this.gameVersions().some((version) => version.value === this.gameVersion()))
        this.gameVersion.set(first.value);
      if (characters.length > 0 && this.versionCount(this.gameVersion()) === 0)
        this.gameVersion.set(characters[0].game_version);
    } catch {
      if (generation === this.generation)
        this.context.fail('Failed to load guild. Please try again.');
    }
  }

  onEditCharacter(character: Character): void {
    if (this.editingCharacter()?.id === character.id) return this.onCharacterFormCancelled();
    this.editingCharacter.set(character);
    this.showCharacterForm.set(true);
  }

  onCharacterSaved(saved: Character): void {
    this.characters.update((list) =>
      list.some((c) => c.id === saved.id)
        ? list.map((c) => (c.id === saved.id ? saved : c))
        : [...list, saved],
    );
    this.showCharacterForm.set(false);
    this.editingCharacter.set(null);
  }

  async onReleaseOwner(character: Character): Promise<void> {
    if (
      this.releasingCharacterId() ||
      !window.confirm(
        `Release ${character.name} from its current owner? Only Battle.net can bind it again.`,
      )
    ) {
      return;
    }
    const generation = this.generation;
    this.actionError.set(null);
    this.releasingCharacterId.set(character.id);
    try {
      const released = await firstValueFrom(this.guildService.releaseOwner(character.id));
      if (generation !== this.generation) return;
      this.characters.update((list) => list.map((c) => (c.id === released.id ? released : c)));
    } catch (error) {
      if (generation !== this.generation) return;
      this.actionError.set(
        error instanceof HttpErrorResponse && error.status === 409
          ? 'Battle.net verified this owner, so the character cannot be released.'
          : 'Failed to release the character. Please try again.',
      );
    } finally {
      this.releasingCharacterId.set(null);
    }
  }

  onCharacterFormCancelled(): void {
    this.showCharacterForm.set(false);
    this.editingCharacter.set(null);
  }

  rankTitle(character: Character): string {
    const label = character.rank === 'main' ? 'Main' : 'Alt';
    return character.rank_override ? `${label} (set by hand)` : label;
  }

  versionCount(version: GameVersion): number {
    return this.characters().filter((c) => c.game_version === version).length;
  }

  classColor(className: string): string {
    return `var(--class-${className.toLowerCase()}, var(--text-primary))`;
  }

  classIcon(className: string): string {
    return findClass(className)?.icon ?? 'unknown-class.svg';
  }

  characterIcon(character: Character): string {
    return specIcon(character.class, character.spec, character.role);
  }

  characterPlayer(character: Character): string | null {
    return discordName(character.owner?.display_name) ?? character.player_name;
  }

  playerTitle(character: Character, player: string): string {
    return character.owner?.server_nick ? `${player} (nickname in the guild's Discord)` : player;
  }
}
