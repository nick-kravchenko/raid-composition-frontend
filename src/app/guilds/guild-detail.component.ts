import { HttpErrorResponse } from '@angular/common/http';
import {
  BattleNetService,
  BattleNetSync,
  activeSync,
  battleNetError,
  realmLabel,
} from '../battlenet.service';
import { ImportStatusComponent } from '../shared/import-status.component';
import { NgTemplateOutlet, TitleCasePipe, UpperCasePipe, isPlatformBrowser } from '@angular/common';
import {
  Component,
  OnInit,
  PLATFORM_ID,
  computed,
  effect,
  untracked,
  DestroyRef,
  inject,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom, forkJoin, of, switchMap } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { CHARACTER_ROLES, findClass, guildGames, nameParts, specIcon } from '../game-data';
import { Character, CharacterRole, GameVersion, Guild, GuildMember } from '../guild.models';
import { GuildService } from '../guild.service';
import { CharacterFormComponent } from './character-form.component';
import { PageHeaderComponent } from '../shared/page-header.component';
import { RankMappingComponent } from './rank-mapping.component';

@Component({
  selector: 'rc-guild-detail',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    RouterLink,
    TitleCasePipe,
    UpperCasePipe,
    CharacterFormComponent,
    ImportStatusComponent,
    PageHeaderComponent,
    RankMappingComponent,
  ],
  templateUrl: './guild-detail.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './guild-detail.component.scss',
})
export class GuildDetailComponent implements OnInit {
  private readonly guildService = inject(GuildService);
  private readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly battleNet = inject(BattleNetService);
  readonly authState = this.authService.state;
  readonly syncImports = signal<BattleNetSync[]>([]);
  readonly syncPending = signal(false);
  readonly syncError = signal('');
  readonly syncActive = activeSync;
  readonly realmLabel = realmLabel;
  private syncTimer: ReturnType<typeof setTimeout> | undefined;
  private syncPolls = 0;
  private generation = 0;
  private syncRequest = 0;
  private initialized = false;
  private seenUser: string | null = null;
  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.generation++;
      clearTimeout(this.syncTimer);
    });
    effect(() => {
      const id = this.currentUser()?.id ?? null;
      if (this.initialized && id !== this.seenUser)
        untracked(() => {
          void this.ngOnInit();
        });
    });
  }
  readonly currentUser = this.authService.currentUser;

  guild = signal<Guild | null>(null);
  members = signal<GuildMember[]>([]);
  characters = signal<Character[]>([]);
  loadError = signal<string | null>(null);
  inviteUrl = signal<string | null>(null);
  generatingInvite = signal(false);
  promotingUserId = signal<string | null>(null);
  unauthenticated = signal(false);
  /** More than one only for older guilds that hold characters of both games. */
  readonly gameVersions = computed(() => guildGames(this.guild()));
  gameVersion = signal<GameVersion>('classicann');
  actionError = signal<string | null>(null);
  inviteCopied = signal(false);
  showCharacterForm = signal(false);
  editingCharacter = signal<Character | null>(null);
  releasingCharacterId = signal<string | null>(null);
  search = signal('');
  roleFilter = signal<CharacterRole | null>(null);
  readonly crumbs = [{ label: 'Guilds', link: ['/guilds'] }];

  isAdmin = computed(() => this.guild()?.membership_role === 'admin');
  isApplicant = computed(() => this.guild()?.membership_role === 'applicant');
  isLeader = computed(() => {
    const role = this.guild()?.membership_role;
    return role === 'admin' || role === 'officer';
  });
  // After rotating, show the new URL; otherwise fall back to the guild's existing invite_url.
  displayInviteUrl = computed(() => this.inviteUrl() ?? (this.guild()?.invite_url || null));

  applicants = computed(() => this.members().filter((m) => m.role === 'applicant'));
  /** Admins handle applicants in their own panel. */
  listedMembers = computed(() =>
    this.isAdmin() ? this.members().filter((m) => m.role !== 'applicant') : this.members(),
  );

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
    this.initialized = true;
    this.seenUser = this.currentUser()?.id ?? null;
    const generation = ++this.generation;
    clearTimeout(this.syncTimer);
    this.syncPolls = 0;
    this.guild.set(null);
    this.members.set([]);
    this.characters.set([]);
    this.syncImports.set([]);
    this.loadError.set(null);
    this.unauthenticated.set(this.authState().status === 'unauthenticated');
    if (this.currentUser() === null) return;

    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.loadError.set('Guild ID is missing.');
      return;
    }

    try {
      // Chained rather than awaited in turn: a gap between requests would let SSR consider the app
      // stable and serialize the loading state.
      const { guild, members, characters } = await firstValueFrom(
        this.guildService.getGuild(id).pipe(
          switchMap((guild) =>
            // The API keeps the roster from applicants until an admin promotes them.
            guild.membership_role === 'applicant'
              ? of({ guild, members: [], characters: [] })
              : forkJoin({
                  guild: of(guild),
                  members: this.guildService.listMembers(id),
                  characters: this.guildService.listCharacters(id),
                }),
          ),
        ),
      );
      if (generation !== this.generation) return;
      this.guild.set(guild);
      this.members.set(members);
      this.characters.set(characters);
      // Open a game this guild plays, preferably one with characters.
      const [first] = this.gameVersions();
      if (!this.gameVersions().some((version) => version.value === this.gameVersion()))
        this.gameVersion.set(first.value);
      if (characters.length > 0 && this.versionCount(this.gameVersion()) === 0)
        this.gameVersion.set(characters[0].game_version);
      if (guild.membership_role !== 'applicant') await this.loadSync(generation);
    } catch {
      if (generation === this.generation)
        this.loadError.set('Failed to load guild. Please try again.');
    }
  }
  private async loadSync(generation: number): Promise<void> {
    const id = this.guild()?.id;
    if (!id) return;
    clearTimeout(this.syncTimer);
    const request = ++this.syncRequest;
    try {
      const wasActive = activeSync(this.syncImports());
      const { imports } = await firstValueFrom(this.battleNet.guildStatus(id));
      if (generation !== this.generation || request !== this.syncRequest) return;
      this.syncImports.set(imports);
      this.syncError.set('');
      if (wasActive && !activeSync(imports)) {
        const guild = await firstValueFrom(this.guildService.getGuild(id));
        if (generation !== this.generation || request !== this.syncRequest) return;
        this.guild.set(guild);
        if (guild.membership_role === 'applicant') {
          this.members.set([]);
          this.characters.set([]);
          return;
        }
        const data = await firstValueFrom(
          forkJoin({
            members: this.guildService.listMembers(id),
            characters: this.guildService.listCharacters(id),
          }),
        );
        if (generation !== this.generation || request !== this.syncRequest) return;
        this.members.set(data.members);
        this.characters.set(data.characters);
      }
      if (activeSync(imports) && this.syncPolls++ < 60 && isPlatformBrowser(this.platformId))
        this.syncTimer = setTimeout(() => void this.loadSync(generation), 5000);
    } catch (error) {
      if (generation === this.generation && request === this.syncRequest) {
        if (error instanceof HttpErrorResponse && [401, 403, 404].includes(error.status)) {
          this.guild.set(null);
          this.members.set([]);
          this.characters.set([]);
          this.syncImports.set([]);
          this.loadError.set(
            'Your guild access changed. Return to Guilds to see your current memberships.',
          );
        } else this.syncError.set(battleNetError(error));
      }
    }
  }
  async refreshRoster(): Promise<void> {
    const id = this.guild()?.id;
    if (!id || !this.isLeader() || this.syncPending()) return;
    clearTimeout(this.syncTimer);
    this.syncRequest++;
    this.syncPending.set(true);
    this.syncError.set('');
    this.syncPolls = 0;
    const generation = this.generation;
    try {
      const { imports } = await firstValueFrom(this.battleNet.syncGuild(id));
      if (generation !== this.generation) return;
      this.syncImports.set(imports);
      await this.loadSync(generation);
    } catch (error) {
      if (generation === this.generation) this.syncError.set(battleNetError(error));
    } finally {
      if (generation === this.generation) this.syncPending.set(false);
    }
  }

  async onGenerateInvite(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;

    this.generatingInvite.set(true);
    try {
      const invite = await firstValueFrom(this.guildService.createInvite(id));
      const origin = isPlatformBrowser(this.platformId) ? window.location.origin : '';
      this.inviteUrl.set(origin + '/guild-invites/' + invite.code);
    } catch {
      this.actionError.set('Failed to create the invite. Please try again.');
    } finally {
      this.generatingInvite.set(false);
    }
  }

  async onPromoteMember(userId: string, role: 'raider' | 'officer'): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;

    this.promotingUserId.set(userId);
    try {
      await firstValueFrom(this.guildService.promoteMember(id, userId, role));
      this.members.update((list) => list.map((m) => (m.user_id === userId ? { ...m, role } : m)));
    } catch {
      this.actionError.set('Failed to promote the member. Please try again.');
    } finally {
      this.promotingUserId.set(null);
    }
  }

  async onRejectApplicant(member: GuildMember): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    if (
      !id ||
      !window.confirm('Reject this guild application? Verified Battle.net ownership is retained.')
    ) {
      return;
    }
    this.actionError.set(null);
    try {
      await firstValueFrom(this.guildService.rejectApplicant(id, member.user_id));
      this.members.update((list) => list.filter((m) => m.user_id !== member.user_id));
      // Verified owners are kept, so only the server knows which characters were released.
      try {
        this.characters.set(await firstValueFrom(this.guildService.listCharacters(id)));
      } catch {
        this.actionError.set('The applicant was rejected. Reload the page to update the roster.');
      }
    } catch {
      this.actionError.set('Failed to reject the applicant. Please try again.');
    }
  }

  async onCopyInvite(): Promise<void> {
    const url = this.displayInviteUrl();
    if (!url) return;
    await navigator.clipboard.writeText(url);
    this.inviteCopied.set(true);
    setTimeout(() => this.inviteCopied.set(false), 2000);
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

  memberName(member: GuildMember): string {
    return member.discord.global_name ?? member.discord.username ?? 'Discord user';
  }

  async onRanksChanged(): Promise<void> {
    const id = this.guild()?.id;
    if (!id) return;
    const generation = this.generation;
    try {
      const characters = await firstValueFrom(this.guildService.listCharacters(id));
      if (generation === this.generation) this.characters.set(characters);
    } catch {
      if (generation === this.generation)
        this.actionError.set('The mapping was saved. Reload the page to update the roster.');
    }
  }

  guildRank(character: Character): string {
    return character.guild_rank_name || `Rank ${(character.guild_rank ?? 0) + 1}`;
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

  readonly nameParts = nameParts;

  classIcon(className: string): string {
    return findClass(className)?.icon ?? 'unknown-class.svg';
  }

  characterIcon(character: Character): string {
    return specIcon(character.class, character.spec, character.role);
  }

  characterPlayer(character: Character): string | null {
    return character.owner?.display_name ?? character.player_name;
  }
}
