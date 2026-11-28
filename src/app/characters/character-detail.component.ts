import { DatePipe, DecimalPipe, TitleCasePipe, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { gameLabel } from '../battlenet.service';
import {
  BATTLENET_SLOTS,
  BisEntry,
  BisService,
  GearSlot,
  bisSpecFor,
  isBis,
} from '../bis/bis-data';
import { CharacterService } from '../character.service';
import { PageTitle } from '../page-title';
import { specIcon } from '../game-data';
import { CharacterDetail, RaidRankRow, RaidRanking, RaidRankings } from '../guild.models';
import { Crumb, PageHeaderComponent } from '../shared/page-header.component';
import { PaperdollComponent, PaperdollItem } from '../shared/paperdoll.component';

/** Opening a character whose data is older than this fetches it again. */
const STALE_MS = 6 * 60 * 60 * 1000;

/** Warcraft Logs' parse colours, from grey to gold. */
export function parseColor(percent: number | null | undefined): string {
  if (percent === null || percent === undefined) return 'parse-none';
  if (percent >= 100) return 'parse-gold';
  if (percent >= 99) return 'parse-pink';
  if (percent >= 95) return 'parse-orange';
  if (percent >= 75) return 'parse-purple';
  if (percent >= 50) return 'parse-blue';
  if (percent >= 25) return 'parse-green';
  return 'parse-gray';
}

/** A character's sheet: Battle.net gear around Warcraft Logs raid rankings. */
@Component({
  selector: 'rc-character-detail',
  imports: [
    PageHeaderComponent,
    PaperdollComponent,
    RouterLink,
    TitleCasePipe,
    DecimalPipe,
    DatePipe,
  ],
  templateUrl: './character-detail.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './character-detail.component.scss',
})
export class CharacterDetailComponent implements OnInit {
  private readonly characterService = inject(CharacterService);
  private readonly authService = inject(AuthService);
  private readonly bisService = inject(BisService);
  private readonly route = inject(ActivatedRoute);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private destroyed = false;

  readonly gameLabel = gameLabel;
  readonly parseColor = parseColor;

  readonly character = signal<CharacterDetail | null>(null);
  readonly loading = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly notFound = signal(false);
  readonly unauthenticated = signal(false);
  readonly refreshingGear = signal(false);
  readonly refreshingLogs = signal(false);
  readonly gearError = signal<string | null>(null);
  readonly logsError = signal<string | null>(null);
  /** Set when Forever logs need the guild's Warcraft Logs link first. */
  readonly logsNeedGuildLink = signal(false);
  readonly bisList = signal<BisEntry[]>([]);

  readonly bisSpec = computed(() => {
    const character = this.character();
    return character ? bisSpecFor(character) : null;
  });

  readonly gear = computed(() => {
    const items: Partial<Record<GearSlot, PaperdollItem>> = {};
    const bis = this.bisList();
    for (const equipped of this.character()?.battlenet?.equipment ?? []) {
      const slot = BATTLENET_SLOTS[equipped.slot];
      if (!slot) continue;
      items[slot] = {
        id: equipped.id,
        name: equipped.name,
        quality: equipped.quality,
        enchantId: equipped.enchant_id,
        gemIds: equipped.gem_ids,
        setItemIds: equipped.set_item_ids,
        badge: bis.length > 0 && isBis(bis, slot, equipped.id) ? 'BiS' : null,
      };
    }
    return items;
  });

  readonly bisCount = computed(
    () => Object.values(this.gear()).filter((item) => item?.badge).length,
  );

  /** "Item level 141 · 7 BiS", leaving out what is unknown. */
  readonly gearSummary = computed(() => {
    const ilvl = this.character()?.battlenet?.equipped_item_level;
    return [
      ilvl ? `Item level ${ilvl}` : null,
      this.bisSpec() && this.bisList().length > 0 ? `${this.bisCount()} BiS` : null,
    ]
      .filter(Boolean)
      .join(' · ');
  });

  /** Rankings in the current shape; older snapshots show nothing until refreshed. */
  readonly rankings = computed<RaidRankings | null>(() => {
    const rankings = this.character()?.warcraftlogs?.rankings as RaidRankings | null | undefined;
    return rankings?.version === 2 ? rankings : null;
  });

  readonly crumbs = computed<Crumb[]>(() => {
    const guild = this.character()?.guild_id;
    return guild ? [{ label: 'Characters', link: ['/guilds', guild, 'characters'] }] : [];
  });

  readonly warcraftLogsUrl = computed(() => {
    const character = this.character();
    if (!character) return null;
    const id = character.warcraftlogs?.warcraftlogs_character_id;
    if (character.game_version === 'forever') {
      return id ? `https://forever.warcraftlogs.com/character/id/${id}` : null;
    }
    if (!character.server) return null;
    const server = character.server.toLowerCase().replace(/[\s']+/g, '-');
    return `https://fresh.warcraftlogs.com/character/${character.region}/${server}/${encodeURIComponent(character.name)}`;
  });

  constructor() {
    inject(PageTitle).showDetail(computed(() => this.character()?.name));
    inject(DestroyRef).onDestroy(() => (this.destroyed = true));
  }

  async ngOnInit(): Promise<void> {
    if (this.authService.currentUser() === null) {
      this.unauthenticated.set(true);
      return;
    }
    const id = this.id();
    if (!id) {
      this.loadError.set('Character ID is missing.');
      return;
    }

    this.loading.set(true);
    try {
      await this.load(id);
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 404) this.notFound.set(true);
      else this.loadError.set('Failed to load character. Please try again.');
      return;
    } finally {
      this.loading.set(false);
    }

    const character = this.character();
    if (!this.browser || !character) return;
    const spec = this.bisSpec();
    if (spec) {
      this.bisService
        .list(character.game_version, spec.id)
        .subscribe((list) => this.destroyed || this.bisList.set(list));
    }
    // Opening the page is what keeps its data current.
    // Snapshots from before gear and per-raid logs were kept count as missing.
    if (this.stale(character.battlenet?.fetched_at) || !character.battlenet?.equipment)
      void this.refreshGear();
    if (this.stale(character.warcraftlogs?.fetched_at) || !this.rankings()) void this.refreshLogs();
  }

  refresh(): void {
    void this.refreshGear();
    void this.refreshLogs();
  }

  icon(character: CharacterDetail): string {
    return specIcon(character.class, character.spec, character.role);
  }

  classColor(character: CharacterDetail): string {
    return `var(--class-${character.class.toLowerCase()}, var(--text-primary))`;
  }

  /** The column the amounts go in. */
  amountLabel(rankings: RaidRankings): string {
    return rankings.metric === 'hps' ? 'HPS' : 'DPS';
  }

  /** "Black Temple bosses + trash", as the old sheet named its rows. */
  rowLabel(raid: RaidRanking, row: RaidRankRow): string {
    const kind = { bosses: 'bosses', bosses_trash: 'bosses + trash', healing: 'healing' }[row.kind];
    return `${raid.name} ${kind}`;
  }

  private async refreshGear(): Promise<void> {
    const id = this.id();
    if (!id || this.refreshingGear()) return;
    this.refreshingGear.set(true);
    this.gearError.set(null);
    try {
      await firstValueFrom(this.characterService.refreshBattleNet(id));
      if (!this.destroyed) await this.load(id);
    } catch {
      this.gearError.set('Battle.net did not answer. The gear shown may be out of date.');
    } finally {
      this.refreshingGear.set(false);
    }
  }

  private async refreshLogs(): Promise<void> {
    const id = this.id();
    if (!id || this.refreshingLogs()) return;
    this.refreshingLogs.set(true);
    this.logsError.set(null);
    this.logsNeedGuildLink.set(false);
    try {
      await firstValueFrom(this.characterService.refreshWarcraftLogs(id));
      if (!this.destroyed) await this.load(id);
    } catch (error) {
      const code = error instanceof HttpErrorResponse ? error.error?.error?.code : null;
      if (code === 'warcraftlogs.guild_link_missing') this.logsNeedGuildLink.set(true);
      else if (code === 'warcraftlogs.busy')
        this.logsError.set(
          'Warcraft Logs refreshes are paused to stay within its limits. The logs shown may be older.',
        );
      else if (code === 'warcraftlogs.character_not_found')
        this.logsError.set('Warcraft Logs has no logs for this character yet.');
      else this.logsError.set('Warcraft Logs did not answer. Try again later.');
    } finally {
      this.refreshingLogs.set(false);
    }
  }

  private async load(id: string): Promise<void> {
    const character = await firstValueFrom(this.characterService.getCharacter(id));
    if (!this.destroyed) this.character.set(character);
  }

  private stale(fetchedAt: string | null | undefined): boolean {
    return !fetchedAt || Date.now() - Date.parse(fetchedAt) > STALE_MS;
  }

  private id(): string | null {
    return this.route.snapshot.paramMap.get('id');
  }
}
