import {
  computed,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink, RouterOutlet } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { GuildService } from '../guild.service';
import { shortUrl } from '../links';
import { GuildContext } from './guild-context';
import { PageTitle } from '../page-title';
import { GuildSelectionService } from './guild-selection.service';

/** Loads the guild an address names for the guild's pages, which are its child routes. */
@Component({
  selector: 'rc-guild',
  imports: [RouterLink, RouterOutlet],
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
      } @else if (context.guild()) {
        @if (context.isApplicant()) {
          <p class="rc-panel">
            Your application is pending. A guild admin needs to approve you before you can see the
            roster.
          </p>
        } @else {
          <router-outlet />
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
  private readonly router = inject(Router);
  private readonly selection = inject(GuildSelectionService);
  protected readonly context = inject(GuildContext);

  readonly authState = this.authService.state;
  readonly currentUser = this.authService.currentUser;
  readonly unauthenticated = signal(false);

  /** The guild as the address names it: its code, or its id in older links. */
  private guildRef: string | null = null;
  private generation = 0;
  private seenUser: string | null | undefined;

  constructor() {
    inject(PageTitle).showGuild(computed(() => this.context.guild()?.name));
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => this.generation++);
    inject(ActivatedRoute)
      .paramMap.pipe(takeUntilDestroyed(destroyRef))
      .subscribe((params) => {
        this.guildRef = params.get('id');
        // Settling an id link on the short code changes the address, not the guild.
        if (this.guildRef !== this.context.guild()?.code) void this.load();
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
    const ref = this.guildRef;
    if (!ref) {
      this.context.fail('Guild ID is missing.');
      return;
    }
    try {
      const guild = await firstValueFrom(this.guildService.resolveGuild(ref));
      if (generation !== this.generation) return;
      this.context.set(guild);
      // Opening a guild, from the picker or a shared link, makes it the one the app shows.
      void this.selection.select(guild);
      if (ref !== guild.code)
        void this.router.navigateByUrl(shortUrl(this.router.url, guild), { replaceUrl: true });
    } catch {
      if (generation === this.generation)
        this.context.fail('Failed to load guild. Please try again.');
    }
  }
}
