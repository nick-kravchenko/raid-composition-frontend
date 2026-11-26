import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, forkJoin } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { CharacterTileComponent } from '../compositions/character-tile.component';
import { RaidGroupsComponent } from '../compositions/raid-groups.component';
import { sanitizeRaids } from '../compositions/composition-editor';
import { CompositionService } from '../compositions/composition.service';
import { Character, Composition, CompositionRaid, Guild } from '../guild.models';
import { GuildService } from '../guild.service';
import { PageHeaderComponent } from '../shared/page-header.component';
import { Boss, ICONS, IconName, RaidRoster, TextExport, Who } from './assignment.models';
import { PANES } from './panes';

const COPIED_MS = 2000;

/** Duties worked out from a composition's raid groups, classes, specs and roles. */
@Component({
  selector: 'rc-assignments',
  imports: [CharacterTileComponent, PageHeaderComponent, RaidGroupsComponent, RouterLink],
  templateUrl: './assignments.component.html',
  styleUrl: './assignments.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssignmentsComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly guildService = inject(GuildService);
  private readonly compositionService = inject(CompositionService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly guildId = this.route.snapshot.paramMap.get('id') ?? '';
  readonly compositionId = this.route.snapshot.paramMap.get('compositionId') ?? '';
  private readonly query = toSignal(this.route.queryParamMap);
  private readonly planDialog = viewChild<ElementRef<HTMLDialogElement>>('planDialog');

  readonly guild = signal<Guild | null>(null);
  readonly composition = signal<Composition | null>(null);
  private readonly roster = signal<ReadonlyMap<string, Character>>(new Map());
  readonly unauthenticated = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly copied = signal<string | null>(null);
  readonly copyError = signal(false);
  readonly plan = signal<Boss | null>(null);

  readonly crumbs = computed(() => [
    { label: 'Guilds', link: ['/guilds'] },
    { label: this.guild()?.name ?? 'Guild', link: ['/guilds', this.guildId] },
    { label: 'Compositions', link: ['/guilds', this.guildId, 'compositions'] },
    {
      label: this.composition()?.name ?? 'Composition',
      link: ['/guilds', this.guildId, 'compositions', this.compositionId],
    },
  ]);
  readonly raids = computed<CompositionRaid[]>(() => {
    const composition = this.composition();
    return composition
      ? sanitizeRaids(composition.raids, composition.raid_size, this.roster())
      : [];
  });
  readonly raidIndex = computed(() => {
    const index = Number(this.query()?.get('raid') ?? 1) - 1;
    return Number.isInteger(index) && index >= 0 && index < this.raids().length ? index : 0;
  });
  readonly raid = computed(() => {
    const slots = (this.raids()[this.raidIndex()]?.slots ?? []).map((id) =>
      id ? this.roster().get(id) : undefined,
    );
    return new RaidRoster(slots, this.auth.currentUser()?.id);
  });
  /** Benched characters of the shown raid; none hides the bench. */
  readonly bench = computed(() => {
    const bench = (this.raids()[this.raidIndex()]?.bench ?? []).flatMap(
      (id) => this.roster().get(id) ?? [],
    );
    return bench.length > 0 ? bench : null;
  });
  readonly panes = computed(() => {
    const game = this.composition()?.game_version;
    return PANES.filter((pane) => game && pane.games.includes(game));
  });
  readonly activePane = computed(
    () => this.panes().find((pane) => pane.key === this.query()?.get('tab')) ?? this.panes()[0],
  );
  readonly pane = computed(() => {
    const game = this.composition()?.game_version;
    return game ? this.activePane()?.build(this.raid(), game) : undefined;
  });

  async ngOnInit(): Promise<void> {
    if (this.auth.currentUser() === null) {
      this.unauthenticated.set(true);
      return;
    }
    await this.load();
  }

  async load(): Promise<void> {
    this.loadError.set(null);
    try {
      const { guild, composition, characters } = await firstValueFrom(
        forkJoin({
          guild: this.guildService.getGuild(this.guildId),
          composition: this.compositionService.get(this.guildId, this.compositionId),
          characters: this.guildService.listCharacters(this.guildId),
        }),
      );
      this.guild.set(guild);
      this.roster.set(
        new Map(
          characters
            .filter((c) => c.game_version === composition.game_version)
            .map((c) => [c.id, c]),
        ),
      );
      this.composition.set(composition);
    } catch (error) {
      this.loadError.set(
        error instanceof HttpErrorResponse && error.status === 403
          ? 'Assignments become available once a guild admin approves you.'
          : 'Failed to load assignments. Please try again.',
      );
    }
  }

  show(params: { raid?: number; tab?: string }): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: params,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  icon(name: IconName): string {
    return `assets/icons/${ICONS[name]}`;
  }

  asCharacter(who: Who): Character | null {
    return typeof who === 'object' ? who : null;
  }

  asText(who: Who): string {
    return typeof who === 'string' ? who : '-';
  }

  async copy(key: string, item: TextExport): Promise<void> {
    this.copyError.set(false);
    try {
      await navigator.clipboard.writeText(item.text);
      this.copied.set(key);
      setTimeout(() => {
        if (this.copied() === key) this.copied.set(null);
      }, COPIED_MS);
    } catch {
      this.copyError.set(true);
    }
  }

  openPlan(boss: Boss): void {
    this.plan.set(boss);
    this.planDialog()?.nativeElement.showModal();
  }

  closePlan(): void {
    this.planDialog()?.nativeElement.close();
  }
}
