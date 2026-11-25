import { HttpErrorResponse } from '@angular/common/http';
import { Component, afterNextRender, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom, filter, take } from 'rxjs';
import { toObservable } from '@angular/core/rxjs-interop';

import { AuthService } from '../auth/auth.service';
import { GuildService } from '../guild.service';
import { Guild } from '../guild.models';

type AcceptInviteStatus = 'loading' | 'success' | 'error' | 'needs-auth' | 'already-member';

@Component({
  selector: 'rc-accept-invite',
  imports: [RouterLink],
  template: `
    <main class="accept-invite">
      <div class="rc-panel">
        @if (status() === 'loading') {
          <h1>Joining guild...</h1>
        } @else if (status() === 'success') {
          <h1>You have joined {{ guild()!.name }}!</h1>
          <p>A guild admin needs to approve you before you can see the roster.</p>
          <a class="btn btn-cta" [routerLink]="['/guilds', guild()!.id]">Go to guild</a>
        } @else if (status() === 'error') {
          <h1>Failed to join guild. The invite link may be invalid or expired.</h1>
          <a class="btn btn-cta" routerLink="/guilds">Your guilds</a>
        } @else if (status() === 'already-member') {
          <h1>You are already a member of this guild.</h1>
          <a class="btn btn-cta" routerLink="/guilds">Your guilds</a>
        } @else if (status() === 'needs-auth') {
          <h1>Sign in to accept this guild invite.</h1>
          <button class="btn btn-cta" type="button" (click)="onLogin()">Login with Discord</button>
        }
      </div>
    </main>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [
    `
      .accept-invite {
        min-height: 100dvh;
        display: grid;
        place-items: center;
        padding: 24px;
      }

      .rc-panel {
        display: grid;
        justify-items: start;
        gap: 12px;
        width: min(100%, 440px);
      }

      h1 {
        font-size: var(--text-xl);
        line-height: var(--leading-xl);
      }

      p {
        color: var(--text-secondary);
      }
    `,
  ],
})
export class AcceptInviteComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly guildService = inject(GuildService);
  private readonly authService = inject(AuthService);

  // Field initializer — valid injection context for toObservable
  private readonly authState$ = toObservable(this.authService.state);

  readonly status = signal<AcceptInviteStatus>('loading');
  readonly guild = signal<Guild | null>(null);

  constructor() {
    // afterNextRender runs only in the browser after hydration completes,
    // preventing SSR/hydration mismatch (NG0100) caused by status changing
    // before the client has finished reconciling the server-rendered HTML.
    afterNextRender(() => {
      this.startAcceptFlow();
    });
  }

  private startAcceptFlow(): void {
    const code = this.route.snapshot.paramMap.get('code');
    const authState = this.authService.state();

    if (authState.status === 'unauthenticated') {
      this.status.set('needs-auth');
      return;
    }

    if (authState.status === 'loading') {
      this.authState$
        .pipe(
          filter((s) => s.status !== 'loading'),
          take(1),
        )
        .subscribe((resolvedState) => {
          if (resolvedState.status === 'unauthenticated') {
            this.status.set('needs-auth');
          } else {
            void this.acceptInvite(code);
          }
        });
      return;
    }

    void this.acceptInvite(code);
  }

  private async acceptInvite(code: string | null): Promise<void> {
    if (!code) {
      this.status.set('error');
      return;
    }

    try {
      const result = await firstValueFrom(this.guildService.acceptInvite(code));
      this.guild.set(result);
      this.status.set('success');
    } catch (error) {
      this.status.set(
        error instanceof HttpErrorResponse && error.status === 409 ? 'already-member' : 'error',
      );
    }
  }

  onLogin(): Promise<void> {
    const code = this.route.snapshot.paramMap.get('code');
    return this.authService.beginDiscordLogin(`/guild-invites/${code}`);
  }
}
