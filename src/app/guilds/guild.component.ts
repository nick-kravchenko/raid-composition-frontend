import { TitleCasePipe, UpperCasePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { realmLabel } from '../battlenet.service';
import { GuildService } from '../guild.service';
import { PageHeaderComponent } from '../shared/page-header.component';
import { GuildContext } from './guild-context';

/** The guild page: header and tabs, with the selected tab as a child route. */
@Component({
  selector: 'rc-guild',
  imports: [
    PageHeaderComponent,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    TitleCasePipe,
    UpperCasePipe,
  ],
  providers: [GuildContext],
  template: `
    <div class="guild-page">
      @if (authState().status === 'error') {
        <div class="rc-panel">
          <p role="alert">Your session could not be loaded. Open your profile to retry.</p>
          <a class="rc-link" routerLink="/profile">Your profile</a>
        </div>
      } @else if (unauthenticated()) {
        <p class="rc-panel">Please sign in to view guild details.</p>
      } @else if (context.error()) {
        <p class="rc-notice rc-notice--error">{{ context.error() }}</p>
      } @else if (context.guild(); as guild) {
        <rc-page-header [heading]="guild.name" [crumbs]="crumbs" [accent]="guild.faction">
          <ng-container badges>
            <span class="rc-badge rc-badge--{{ guild.faction }}">{{
              guild.faction | titlecase
            }}</span>
            @for (version of context.gameVersions(); track version.value) {
              @if (version.label !== guild.realm) {
                <span class="rc-badge">{{ version.label }}</span>
              }
            }
            <span class="rc-badge"
              >{{ realmLabel(guild.realm) }} · {{ guild.region | uppercase }}</span
            >
            @if (guild.membership_role) {
              <span class="rc-badge rc-badge--gold"
                >Your role: {{ guild.membership_role | titlecase }}</span
              >
            }
          </ng-container>
        </rc-page-header>

        @if (context.isApplicant()) {
          <p class="rc-panel">
            Your application is pending. A guild admin needs to approve you before you can see the
            roster.
          </p>
        } @else {
          <div>
            <nav class="rc-folder-tabs" aria-label="Guild sections">
              @for (tab of tabs; track tab.path) {
                <a
                  [routerLink]="tab.path"
                  routerLinkActive
                  #active="routerLinkActive"
                  [attr.aria-current]="active.isActive ? 'page' : null"
                  >{{ tab.label }}</a
                >
              }
            </nav>
            <div class="rc-folder-pane">
              <router-outlet />
            </div>
          </div>
        }
      } @else {
        <p class="rc-muted">Loading&hellip;</p>
      }
    </div>
  `,
  styles: `
    .guild-page {
      display: grid;
      gap: 14px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuildComponent {
  private readonly authService = inject(AuthService);
  private readonly guildService = inject(GuildService);
  protected readonly context = inject(GuildContext);

  readonly authState = this.authService.state;
  readonly currentUser = this.authService.currentUser;
  readonly unauthenticated = signal(false);
  readonly realmLabel = realmLabel;
  readonly crumbs = [{ label: 'Guilds', link: ['/guilds'] }];
  readonly tabs = [
    { path: 'characters', label: 'Characters' },
    { path: 'compositions', label: 'Compositions' },
  ];

  private guildId: string | null = null;
  private generation = 0;
  private seenUser: string | null | undefined;

  constructor() {
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => this.generation++);
    inject(ActivatedRoute)
      .paramMap.pipe(takeUntilDestroyed(destroyRef))
      .subscribe((params) => {
        this.guildId = params.get('id');
        void this.load();
      });
    // Signing in or out, or as someone else, changes what the guild shows.
    effect(() => {
      const user = this.currentUser()?.id ?? null;
      if (this.seenUser !== undefined && user !== this.seenUser) untracked(() => void this.load());
    });
  }

  private async load(): Promise<void> {
    this.seenUser = this.currentUser()?.id ?? null;
    const generation = ++this.generation;
    this.context.set(null);
    this.unauthenticated.set(this.authState().status === 'unauthenticated');
    if (this.currentUser() === null) return;
    if (!this.guildId) {
      this.context.fail('Guild ID is missing.');
      return;
    }
    try {
      const guild = await firstValueFrom(this.guildService.getGuild(this.guildId));
      if (generation === this.generation) this.context.set(guild);
    } catch {
      if (generation === this.generation)
        this.context.fail('Failed to load guild. Please try again.');
    }
  }
}
