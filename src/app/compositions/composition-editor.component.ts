import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom, forkJoin, of, switchMap } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import {
  atLevelCap,
  CHARACTER_ROLES,
  LEVEL_CAP,
  GAME_VERSIONS,
  RAID_SIZES,
  ROLE_FILTERS,
  RoleFilterOption,
  findClass,
} from '../game-data';
import {
  Character,
  CharacterRank,
  CharacterRole,
  Composition,
  CompositionFlex,
  CompositionRaid,
  FlexSpec,
  Guild,
} from '../guild.models';
import { GuildService } from '../guild.service';
import { GuildContext } from '../guilds/guild-context';
import { shortUrl } from '../links';
import { PageHeaderComponent } from '../shared/page-header.component';
import { PageTitle } from '../page-title';
import { ConfirmOverlayComponent } from '../shared/confirm-overlay.component';
import { IconComponent } from '../shared/icon.component';
import { CharacterTileComponent } from './character-tile.component';
import { RaidGroupsComponent } from './raid-groups.component';
import {
  Roster,
  applyFlex,
  autoPlace,
  clearRaid,
  discordPings,
  emptyRaid,
  isAvailable,
  moveSlot,
  moveToBench,
  mrtExport,
  placeInSlot,
  pruneFlex,
  removeCharacter,
  resizeRaids,
  sanitizeRaids,
  withFlex,
} from './composition-editor';
import { CompositionService } from './composition.service';

type DragSource =
  | { kind: 'roster'; id: string }
  | { kind: 'slot'; raid: number; slot: number; id: string }
  | { kind: 'bench'; raid: number; id: string };

type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'conflict' | 'error';

/** Imported characters have no role until someone sets it; they match any filter of their class. */
function matchesRoleFilter(character: Character, keys: ReadonlySet<string>): boolean {
  if (character.role !== 'unknown') return keys.has(`${character.class}_${character.role}`);
  return [...keys].some((key) => key.startsWith(`${character.class}_`));
}

const AUTOSAVE_DELAY_MS = 500;
const HIGHLIGHT_MS = 2000;
const COPIED_MS = 2000;

@Component({
  selector: 'rc-composition-editor',
  imports: [
    RouterLink,
    CharacterTileComponent,
    ConfirmOverlayComponent,
    IconComponent,
    PageHeaderComponent,
    RaidGroupsComponent,
  ],
  templateUrl: './composition-editor.component.html',
  styleUrl: './composition-editor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompositionEditorComponent implements OnInit, OnDestroy {
  private readonly authService = inject(AuthService);
  private readonly guildService = inject(GuildService);
  private readonly compositionService = inject(CompositionService);
  private readonly route = inject(ActivatedRoute);

  private readonly router = inject(Router);
  private readonly context = inject(GuildContext);
  /** The composition as the address names it: its number, or its id in older links. */
  private readonly compositionRef = this.route.snapshot.paramMap.get('compositionId') ?? '';

  readonly sizes = RAID_SIZES;
  readonly roleFilters = ROLE_FILTERS;
  readonly roles: { value: CharacterRole; label: string }[] = [
    { value: 'tank', label: 'Tank' },
    { value: 'melee', label: 'Melee' },
    { value: 'ranged', label: 'Ranged' },
    { value: 'heal', label: 'Healer' },
  ];

  readonly guild = signal<Guild | null>(null);
  readonly composition = signal<Composition | null>(null);
  readonly characters = signal<Character[]>([]);
  readonly name = signal('');
  private readonly _title = inject(PageTitle).showDetail(computed(() => this.name().trim()));
  readonly raidSize = signal(25);
  readonly raids = signal<CompositionRaid[]>([]);
  /** Specs characters play in this composition instead of their own. */
  readonly flex = signal<CompositionFlex>({});
  /** The open flex menu: whose spec, and where on screen. */
  readonly flexMenu = signal<{ id: string; top: number; left: number } | null>(null);
  readonly unauthenticated = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly saveStatus = signal<SaveStatus>('saved');
  readonly saveError = signal<string | null>(null);
  readonly highlightId = signal<string | null>(null);
  readonly copied = signal<string | null>(null);
  readonly editingTitle = signal<number | null>(null);
  readonly confirmation = signal<{ raid: number; action: 'clear' | 'remove' } | null>(null);
  readonly rankFilter = signal<CharacterRank | ''>('');
  /** Hides characters below the level cap; on by default, since they rarely raid. */
  readonly capFilter = signal(true);
  readonly levelCap = computed(() => {
    const version = this.composition()?.game_version;
    return version ? LEVEL_CAP[version] : null;
  });
  /** Unplaced characters before any filter, to tell "all placed" from "all filtered out". */
  readonly unplacedCount = computed(() => {
    const raids = this.raids();
    const roster = this.roster();
    return this.characters().filter((c) => isAvailable(raids, c, roster)).length;
  });
  readonly roleFilterKeys = signal<ReadonlySet<string>>(new Set());

  private readonly raidGroups = viewChild<ElementRef<HTMLElement>>('raidGroups');
  private readonly titleInput = viewChild<ElementRef<HTMLInputElement>>('titleInput');
  private drag: DragSource | null = null;
  private revision = 0;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private saving = false;
  private inFlight: Promise<void> = Promise.resolve();
  private dirty = false;
  private destroyed = false;

  /** The guild's short code for links, once known. */
  readonly guildCode = computed(() => this.guild()?.code ?? this.context.guild()?.code ?? '');

  readonly canEdit = computed(() => {
    const role = this.guild()?.membership_role;
    return role === 'admin' || role === 'officer';
  });
  readonly versionLabel = computed(
    () => GAME_VERSIONS.find((v) => v.value === this.composition()?.game_version)?.label ?? '',
  );
  readonly roster = computed<Roster>(
    () => new Map(applyFlex(this.characters(), this.flex()).map((c) => [c.id, c])),
  );
  /** The character whose flex menu is open, and the specs its class can play. */
  readonly flexChoices = computed(() => {
    const menu = this.flexMenu();
    const character = menu ? this.roster().get(menu.id) : undefined;
    if (!character) return null;
    const mainSpec = character.main_spec ?? character.spec;
    const mainRole = character.main_role ?? character.role;
    return {
      character,
      options: (findClass(character.class)?.specs ?? []).map((option) => ({
        ...option,
        current: option.spec === character.spec && option.role === character.role,
        main: option.spec === mainSpec && option.role === mainRole,
      })),
    };
  });
  /** Each raid's slots and bench as characters, for drawing. */
  readonly raidViews = computed(() =>
    this.raids().map((raid) => ({
      slots: raid.slots.map((id) => this.character(id)),
      bench: raid.bench.map((id) => this.character(id)),
    })),
  );
  readonly availableCharacters = computed(() => {
    const raids = this.raids();
    const roster = this.roster();
    const rank = this.rankFilter();
    const keys = this.roleFilterKeys();
    return this.characters()
      .filter((c) => isAvailable(raids, c, roster))
      .filter((c) => !this.capFilter() || atLevelCap(c))
      .filter((c) => !rank || c.rank === rank)
      .filter((c) => keys.size === 0 || matchesRoleFilter(c, keys))
      .sort((a, b) => a.class.localeCompare(b.class) || a.name.localeCompare(b.name));
  });

  async ngOnInit(): Promise<void> {
    if (this.authService.currentUser() === null) {
      this.unauthenticated.set(true);
      return;
    }
    await this.load();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
      void this.save();
    }
  }

  /** Lets the page be left once the last change is stored, so the next page sees it. */
  async flush(): Promise<true> {
    await this.inFlight;
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
      await this.save();
    }
    return true;
  }

  async load(): Promise<void> {
    this.loadError.set(null);
    try {
      const { guild, composition, characters } = await firstValueFrom(
        // The guild page loaded the guild before opening this page.
        of(this.context.guild()!).pipe(
          switchMap((guild) =>
            forkJoin({
              guild: of(guild),
              composition: this.compositionService.resolve(guild.id, this.compositionRef),
              characters: this.guildService.listCharacters(guild.id),
            }),
          ),
        ),
      );
      const versionCharacters = characters.filter(
        (c) => c.game_version === composition.game_version,
      );
      this.guild.set(guild);
      this.composition.set(composition);
      this.characters.set(versionCharacters);
      this.name.set(composition.name);
      this.raidSize.set(composition.raid_size);
      this.revision = composition.revision;
      this.flex.set(composition.flex ?? {});
      this.raids.set(sanitizeRaids(composition.raids, composition.raid_size, this.roster()));
      this.dirty = false;
      this.saveStatus.set('saved');
      this.saveError.set(null);
      const url = shortUrl(this.router.url, guild, composition);
      if (url !== this.router.url) void this.router.navigateByUrl(url, { replaceUrl: true });
    } catch (error) {
      this.loadError.set(
        error instanceof HttpErrorResponse && error.status === 403
          ? 'Compositions become available once a guild admin approves you.'
          : 'Failed to load composition. Please try again.',
      );
    }
  }

  clearFilters(): void {
    this.rankFilter.set('');
    this.roleFilterKeys.set(new Set());
    this.capFilter.set(false);
  }

  // Rendering helpers

  character(id: string | null): Character | undefined {
    return id ? this.roster().get(id) : undefined;
  }

  roleCount(raid: CompositionRaid, role: CharacterRole): number {
    return raid.slots.filter((id) => this.character(id)?.role === role).length;
  }

  rankCount(raid: CompositionRaid, rank: CharacterRank): number {
    return raid.slots.filter((id) => this.character(id)?.rank === rank).length;
  }

  roleFilterActive(option: RoleFilterOption): boolean {
    const keys = this.roleFilterKeys();
    return keys.size === 0 || keys.has(option.key);
  }

  toggleRoleFilter(option: RoleFilterOption): void {
    this.roleFilterKeys.update((keys) => {
      const next = new Set(keys);
      if (!next.delete(option.key)) next.add(option.key);
      return next;
    });
  }

  // Editing

  onRosterClick(id: string): void {
    this.apply(autoPlace(this.raids(), id, this.roster()));
  }

  onSlotClick(id: string | null): void {
    if (id) this.apply(removeCharacter(this.raids(), id));
  }

  onBenchClick(id: string): void {
    this.apply(removeCharacter(this.raids(), id));
  }

  openFlexMenu(id: string, anchor: HTMLElement): void {
    if (!this.canEdit()) return;
    const box = anchor.getBoundingClientRect();
    this.flexMenu.set({ id, top: box.bottom + 4, left: box.left });
  }

  closeFlexMenu(): void {
    this.flexMenu.set(null);
  }

  /** Plays `choice` in this composition; null, or the character's own spec, clears the flex. */
  chooseFlex(choice: FlexSpec | null): void {
    const target = this.flexChoices();
    this.flexMenu.set(null);
    if (!target || !this.canEdit()) return;
    const next = withFlex(this.flex(), target.character, choice);
    if (JSON.stringify(next) === JSON.stringify(this.flex())) return;
    this.flex.set(next);
    this.scheduleSave();
  }

  onDragStart(source: DragSource): void {
    this.drag = source;
  }

  onDragEnd(): void {
    this.drag = null;
  }

  onSlotDrop(event: DragEvent, raid: number, slot: number): void {
    event.preventDefault();
    const source = this.drag;
    this.drag = null;
    if (!source) return;
    const result =
      source.kind === 'slot'
        ? moveSlot(this.raids(), source.raid, source.slot, raid, slot, this.roster())
        : placeInSlot(this.raids(), raid, slot, source.id, this.roster());
    if (result.conflictId) {
      this.highlight(result.conflictId);
      return;
    }
    this.apply(result.raids);
  }

  onBenchDrop(event: DragEvent, raid: number): void {
    event.preventDefault();
    const source = this.drag;
    this.drag = null;
    if (source) this.apply(moveToBench(this.raids(), raid, source.id));
  }

  onConfirm(): void {
    const confirmation = this.confirmation();
    this.confirmation.set(null);
    if (!confirmation) return;
    this.apply(
      confirmation.action === 'clear'
        ? clearRaid(this.raids(), confirmation.raid)
        : this.raids().filter((_, i) => i !== confirmation.raid),
    );
  }

  startTitleEdit(index: number): void {
    this.editingTitle.set(index);
    setTimeout(() => this.titleInput()?.nativeElement.focus());
  }

  onAddRaid(): void {
    const raids = this.raids();
    this.apply([...raids, emptyRaid(this.raidSize(), `Raid #${raids.length + 1}`)]);
  }

  onTitleChange(index: number, title: string): void {
    this.apply(this.raids().map((raid, i) => (i === index ? { ...raid, title } : raid)));
  }

  onNameChange(name: string): void {
    this.name.set(name);
    if (name.trim()) this.scheduleSave();
  }

  onRaidSizeChange(size: number): void {
    this.raidSize.set(size);
    this.apply(resizeRaids(this.raids(), size, this.roster()));
  }

  // Raid tools

  onCopyMrt(raid: CompositionRaid, index: number): Promise<void> {
    return this.copyText(mrtExport(raid, this.roster()), `mrt-${index}`);
  }

  onCopyPings(raid: CompositionRaid, index: number): Promise<void> {
    const userId = this.authService.currentUser()?.id;
    return this.copyText(discordPings(raid, this.roster(), userId), `pings-${index}`);
  }

  onCopyLink(): Promise<void> {
    return this.copyText(window.location.href, 'link');
  }

  async onCopyImage(element?: HTMLElement, key = 'image'): Promise<void> {
    const target = element ?? this.raidGroups()?.nativeElement;
    if (!target) return;
    const { default: html2canvas } = await import('html2canvas-pro');
    const canvas = await html2canvas(target, { backgroundColor: '#404040' });
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
    if (blob) {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      this.flashCopied(key);
    }
  }

  private async copyText(text: string, key: string): Promise<void> {
    await navigator.clipboard.writeText(text);
    this.flashCopied(key);
  }

  private flashCopied(key: string): void {
    this.copied.set(key);
    setTimeout(() => this.copied.set(null), COPIED_MS);
  }

  private highlight(id: string): void {
    this.highlightId.set(id);
    setTimeout(() => this.highlightId.set(null), HIGHLIGHT_MS);
  }

  // Saving

  private apply(raids: CompositionRaid[]): void {
    if (raids === this.raids()) return;
    this.raids.set(raids);
    // Leaving the composition ends a flex; placed again, a character starts at its own spec.
    this.flex.update((flex) => pruneFlex(raids, flex));
    this.scheduleSave();
  }

  private scheduleSave(): void {
    if (!this.canEdit() || this.saveStatus() === 'conflict') return;
    this.dirty = true;
    this.saveStatus.set('unsaved');
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      void this.save();
    }, AUTOSAVE_DELAY_MS);
  }

  private save(): Promise<void> {
    if (!this.saving) this.inFlight = this.send();
    return this.inFlight;
  }

  private async send(): Promise<void> {
    this.saving = true;
    this.dirty = false;
    this.saveStatus.set('saving');
    try {
      const saved = await firstValueFrom(
        this.compositionService.update(this.guild()!.id, this.composition()!.id, {
          name: this.name().trim(),
          raid_size: this.raidSize(),
          raids: this.raids(),
          flex: this.flex(),
          revision: this.revision,
        }),
      );
      this.revision = saved.revision;
      this.saveError.set(null);
      this.saveStatus.set(this.dirty ? 'unsaved' : 'saved');
    } catch (error) {
      this.handleSaveError(error);
    } finally {
      this.saving = false;
    }
    // Changes made while the request was in flight.
    if (this.dirty && !this.saveTimer && !this.destroyed && this.saveStatus() === 'unsaved') {
      await this.save();
    }
  }

  private handleSaveError(error: unknown): void {
    this.dirty = false;
    if (error instanceof HttpErrorResponse && error.status === 409) {
      this.saveStatus.set('conflict');
      this.saveError.set('Someone else changed this composition. Reload to continue.');
      return;
    }
    this.saveStatus.set('error');
    this.saveError.set(
      error instanceof HttpErrorResponse && error.status === 400 && error.error?.error?.message
        ? error.error.error.message
        : 'Could not save your last change.',
    );
  }
}
