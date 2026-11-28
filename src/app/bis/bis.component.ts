import { TitleCasePipe, isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, PLATFORM_ID, computed, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { of, switchMap } from 'rxjs';

import { GameVersion } from '../guild.models';
import { GuildSelectionService } from '../guilds/guild-selection.service';
import { PageHeaderComponent } from '../shared/page-header.component';
import { PageTitle } from '../page-title';
import { PaperdollComponent, PaperdollItem } from '../shared/paperdoll.component';
import {
  BIS_PHASE,
  BIS_SPECS,
  BisService,
  BisSpec,
  GearSlot,
  LEFT_SLOTS,
  RIGHT_SLOTS,
  SLOT_LABELS,
  WEAPON_SLOTS,
  WOWHEAD_PATH,
} from './bis-data';

/** The games as the address names them. */
export const BIS_GAMES: { path: string; game: GameVersion; label: string }[] = [
  { path: 'tbc', game: 'classicann', label: 'TBC Anniversary' },
  { path: 'forever', game: 'forever', label: 'WoW Forever' },
];

const SLOT_ORDER: GearSlot[] = [...LEFT_SLOTS, ...RIGHT_SLOTS, ...WEAPON_SLOTS];

/** Best-in-slot gear for each spec, on the character sheet with the alternatives beside it. */
@Component({
  selector: 'rc-bis',
  imports: [PageHeaderComponent, PaperdollComponent, RouterLink, TitleCasePipe],
  templateUrl: './bis.component.html',
  styleUrl: './bis.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BisComponent {
  private readonly bisService = inject(BisService);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap);
  private readonly query = toSignal(this.route.queryParamMap);
  private readonly selection = inject(GuildSelectionService);
  readonly specId = computed(() => this.params()?.get('spec') ?? undefined);

  /**
   * The games the picked guild plays decide the lists; without a guild, every game is offered.
   * Only a guild playing both games gets a choice, kept in `?game=`.
   */
  readonly games = computed(() => {
    const played = this.selection.current()?.game_versions ?? [];
    const games = BIS_GAMES.filter((g) => played.includes(g.game));
    return games.length > 0 ? games : BIS_GAMES;
  });
  readonly game = computed<GameVersion>(() => {
    const asked = this.query()?.get('game');
    return (this.games().find((g) => g.path === asked) ?? this.games()[0]).game;
  });
  readonly phase = computed(() => BIS_PHASE[this.game()]);
  readonly specs = computed(() => BIS_SPECS[this.game()]);
  /** Specs grouped by class, in the order the lists name them. */
  readonly classes = computed(() => {
    const groups = new Map<string, BisSpec[]>();
    for (const spec of this.specs()) {
      groups.set(spec.classId, [...(groups.get(spec.classId) ?? []), spec]);
    }
    return [...groups.entries()].map(([classId, specs]) => ({ classId, specs }));
  });
  readonly spec = computed(
    () => this.specs().find((s) => s.id === this.specId()) ?? this.specs().at(0) ?? null,
  );
  private readonly _title = inject(PageTitle).showDetail(
    computed(() => {
      const spec = this.spec();
      const game = BIS_GAMES.find((g) => g.game === this.game())?.label;
      if (!spec) return game;
      const name = spec.spec ? `${spec.label} ${titleCase(spec.classId)}` : spec.label;
      return `${name} (${game})`;
    }),
  );

  readonly list = toSignal(
    toObservable(computed(() => ({ game: this.game(), spec: this.spec() }))).pipe(
      switchMap(({ game, spec }) =>
        spec && this.browser ? this.bisService.list(game, spec.id) : of([]),
      ),
    ),
    { initialValue: [] },
  );

  readonly items = computed(() => {
    const items: Partial<Record<GearSlot, PaperdollItem>> = {};
    for (const entry of this.list()) {
      items[entry.slot] = {
        id: entry.item.id,
        name: entry.item.name,

        // A few alternatives keep the sheet readable; Wowhead's guide lists the rest.
        alts: entry.alts?.slice(0, 4).map((alt) => ({ id: alt.id, name: alt.name })),
      };
    }
    return items;
  });

  /** Every slot's pick with where it drops, in sheet order. */
  readonly rows = computed(() =>
    [...this.list()]
      .sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot))
      .map((entry) => ({ ...entry, label: SLOT_LABELS[entry.slot] })),
  );

  itemHref(id: number): string {
    return `https://www.wowhead.com/${WOWHEAD_PATH[this.game()]}/item=${id}`;
  }

  classColor(classId: string): string {
    return `var(--class-${classId}, var(--text-primary))`;
  }
}

function titleCase(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}
