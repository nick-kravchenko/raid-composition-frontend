import { HttpErrorResponse } from '@angular/common/http';
import {
  DatePipe,
  NgTemplateOutlet,
  TitleCasePipe,
  UpperCasePipe,
  isPlatformBrowser,
} from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  PLATFORM_ID,
  computed,
  linkedSignal,
  inject,
  signal,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';

import {
  BattleNetService,
  BattleNetSync,
  activeSync,
  battleNetError,
  realmLabel,
} from '../battlenet.service';
import { DiscordLink, GameVersion, GuildMember } from '../guild.models';
import { GuildService } from '../guild.service';
import { discordName } from '../shared/discord-name';
import { FactionIconComponent } from '../shared/faction-icon.component';
import { ImportStatusComponent } from '../shared/import-status.component';
import { PageHeaderComponent } from '../shared/page-header.component';
import { GuildContext } from './guild-context';
import { RankMappingComponent } from './rank-mapping.component';

/** The guild's data and upkeep: members and applicants, roster sync and main/alt by rank. */
@Component({
  selector: 'rc-guild-settings',
  imports: [
    DatePipe,
    FactionIconComponent,
    ImportStatusComponent,
    NgTemplateOutlet,
    PageHeaderComponent,
    RankMappingComponent,
    TitleCasePipe,
    UpperCasePipe,
  ],
  templateUrl: './guild-settings.component.html',
  styleUrl: './guild-settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuildSettingsComponent implements OnInit {
  private readonly guildService = inject(GuildService);
  private readonly battleNet = inject(BattleNetService);
  private readonly context = inject(GuildContext);
  private readonly platformId = inject(PLATFORM_ID);

  readonly guild = this.context.guild;
  readonly gameVersions = this.context.gameVersions;
  readonly isAdmin = this.context.isAdmin;
  readonly isLeader = this.context.isLeader;
  readonly realmLabel = realmLabel;

  readonly members = signal<GuildMember[]>([]);
  readonly promotingUserId = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly playsForever = computed(() => this.gameVersions().some((v) => v.value === 'forever'));
  readonly savedWarcraftLogsUrl = computed(() => {
    const id = this.guild()?.warcraftlogs_guild_id;
    return id ? `https://forever.warcraftlogs.com/guild/id/${id}` : '';
  });
  readonly warcraftLogsLink = linkedSignal(() => this.savedWarcraftLogsUrl());
  readonly savingLink = signal(false);
  readonly linkError = signal<string | null>(null);
  readonly applicants = computed(() => this.members().filter((m) => m.role === 'applicant'));
  /** Admins handle applicants in their own list. */
  readonly listedMembers = computed(() =>
    this.isAdmin() ? this.members().filter((m) => m.role !== 'applicant') : this.members(),
  );

  readonly syncImports = signal<BattleNetSync[]>([]);
  readonly syncPending = signal(false);
  readonly syncError = signal('');
  readonly syncActive = activeSync;
  /** The linked Discord server; null until loaded (admins only). */
  readonly discord = signal<DiscordLink | null>(null);
  readonly discordBusy = signal<'connect' | 'resync' | 'unlink' | null>(null);
  readonly discordError = signal<string | null>(null);
  readonly discordNotice = signal<string | null>(null);
  /** The game whose in-game ranks are mapped. */
  readonly rankGame = signal<GameVersion>('classicann');

  private syncTimer: ReturnType<typeof setTimeout> | undefined;
  private syncPolls = 0;
  private syncRequest = 0;
  private generation = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.generation++;
      clearTimeout(this.syncTimer);
    });
  }

  async ngOnInit(): Promise<void> {
    const generation = ++this.generation;
    const [first] = this.gameVersions();
    if (first) this.rankGame.set(first.value);
    const discord = this.loadDiscord(generation);
    try {
      const members = await firstValueFrom(this.guildService.listMembers(this.context.id));
      if (generation !== this.generation) return;
      this.members.set(members);
    } catch {
      if (generation === this.generation)
        this.actionError.set('Failed to load the members. Please try again.');
    }
    await Promise.all([discord, this.loadSync(generation)]);
  }

  private async loadSync(generation: number): Promise<void> {
    const id = this.context.id;
    clearTimeout(this.syncTimer);
    const request = ++this.syncRequest;
    try {
      const wasActive = activeSync(this.syncImports());
      const { imports } = await firstValueFrom(this.battleNet.guildStatus(id));
      if (generation !== this.generation || request !== this.syncRequest) return;
      this.syncImports.set(imports);
      this.syncError.set('');
      if (wasActive && !activeSync(imports)) {
        // Roles follow in-game ranks; losing access closes this page.
        const guild = await firstValueFrom(this.guildService.getGuild(id));
        if (generation !== this.generation || request !== this.syncRequest) return;
        this.context.set(guild);
        if (guild.membership_role === 'applicant') return;
        const members = await firstValueFrom(this.guildService.listMembers(id));
        if (generation !== this.generation || request !== this.syncRequest) return;
        this.members.set(members);
      }
      if (activeSync(imports) && this.syncPolls++ < 60 && isPlatformBrowser(this.platformId))
        this.syncTimer = setTimeout(() => void this.loadSync(generation), 5000);
    } catch (error) {
      if (generation !== this.generation || request !== this.syncRequest) return;
      if (error instanceof HttpErrorResponse && [401, 403, 404].includes(error.status))
        this.context.fail(
          'Your guild access changed. Pick another guild in the header to continue.',
        );
      else this.syncError.set(battleNetError(error));
    }
  }

  async refreshRoster(): Promise<void> {
    if (!this.isLeader() || this.syncPending()) return;
    clearTimeout(this.syncTimer);
    this.syncRequest++;
    this.syncPending.set(true);
    this.syncError.set('');
    this.syncPolls = 0;
    const generation = this.generation;
    try {
      const { imports } = await firstValueFrom(this.battleNet.syncGuild(this.context.id));
      if (generation !== this.generation) return;
      this.syncImports.set(imports);
      await this.loadSync(generation);
    } catch (error) {
      if (generation === this.generation) this.syncError.set(battleNetError(error));
    } finally {
      if (generation === this.generation) this.syncPending.set(false);
    }
  }

  async onPromoteMember(userId: string, role: 'raider' | 'officer'): Promise<void> {
    this.promotingUserId.set(userId);
    try {
      await firstValueFrom(this.guildService.promoteMember(this.context.id, userId, role));
      this.members.update((list) => list.map((m) => (m.user_id === userId ? { ...m, role } : m)));
    } catch {
      this.actionError.set('Failed to promote the member. Please try again.');
    } finally {
      this.promotingUserId.set(null);
    }
  }

  async onRejectApplicant(member: GuildMember): Promise<void> {
    if (
      !window.confirm('Reject this guild application? Verified Battle.net ownership is retained.')
    )
      return;
    this.actionError.set(null);
    try {
      await firstValueFrom(this.guildService.rejectApplicant(this.context.id, member.user_id));
      this.members.update((list) => list.filter((m) => m.user_id !== member.user_id));
    } catch {
      this.actionError.set('Failed to reject the applicant. Please try again.');
    }
  }

  memberName(member: GuildMember): string {
    return (
      discordName(
        member.discord.display_name,
        member.discord.global_name,
        member.discord.username,
      ) ?? 'Discord user'
    );
  }

  private async loadDiscord(generation: number): Promise<void> {
    if (!this.isAdmin()) return;
    try {
      const link = await firstValueFrom(this.guildService.discordLink(this.context.id));
      if (generation === this.generation) this.discord.set(link);
    } catch {
      if (generation === this.generation)
        this.discordError.set('Failed to load the Discord server. Please try again.');
    }
  }

  /** Leaves for Discord, where the admin picks a server; Discord sends them back afterwards. */
  async connectDiscord(): Promise<void> {
    if (this.discordBusy()) return;
    this.discordBusy.set('connect');
    this.discordError.set(null);
    try {
      const url = await firstValueFrom(this.guildService.discordInstallUrl(this.context.id));
      window.location.assign(url);
    } catch {
      this.discordError.set('Failed to start connecting Discord. Please try again.');
      this.discordBusy.set(null);
    }
  }

  async resyncDiscord(): Promise<void> {
    if (this.discordBusy()) return;
    this.discordBusy.set('resync');
    this.discordError.set(null);
    this.discordNotice.set(null);
    try {
      await firstValueFrom(this.guildService.resyncDiscord(this.context.id));
      this.discordNotice.set('Resync started. Names update within a minute.');
    } catch (error) {
      const status = error instanceof HttpErrorResponse ? error.status : 0;
      this.discordError.set(
        status === 429
          ? 'A resync ran recently. Try again in a few minutes.'
          : status === 503
            ? 'The bot is not reachable right now. Try again later.'
            : 'Failed to start the resync. Please try again.',
      );
    } finally {
      this.discordBusy.set(null);
    }
  }

  async unlinkDiscord(): Promise<void> {
    if (this.discordBusy()) return;
    if (
      !window.confirm(
        'Unlink the Discord server? Names fall back to Discord profiles. The bot stays in the server until you remove it there.',
      )
    )
      return;
    this.discordBusy.set('unlink');
    this.discordError.set(null);
    this.discordNotice.set(null);
    try {
      await firstValueFrom(this.guildService.unlinkDiscord(this.context.id));
      this.discord.set({ linked: false, server: null });
    } catch {
      this.discordError.set('Failed to unlink the Discord server. Please try again.');
    } finally {
      this.discordBusy.set(null);
    }
  }

  async saveWarcraftLogsLink(): Promise<void> {
    this.savingLink.set(true);
    this.linkError.set(null);
    try {
      const guild = await firstValueFrom(
        this.guildService.setWarcraftLogsLink(this.context.id, this.warcraftLogsLink().trim()),
      );
      this.context.set({ ...this.guild()!, warcraftlogs_guild_id: guild.warcraftlogs_guild_id });
    } catch (error) {
      this.linkError.set(
        error instanceof HttpErrorResponse && error.status === 400
          ? 'That is not a Warcraft Logs guild link. Open the guild on Warcraft Logs and copy its address.'
          : 'Failed to save the link. Please try again.',
      );
    } finally {
      this.savingLink.set(false);
    }
  }
}
