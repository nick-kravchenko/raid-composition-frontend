import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, afterNextRender, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { GuildService } from '../guild.service';

/** Why adding the bot failed, in words for the admin who tried. */
export function discordInstallError(error: unknown): string {
  const code = error instanceof HttpErrorResponse ? error.error?.error?.code : '';
  switch (code) {
    case 'discord.install_cancelled':
      return 'Adding the bot was cancelled. You can try again from the guild settings.';
    case 'discord.invalid_install_state':
      return 'This link expired or was started by another account. Start again from the guild settings.';
    case 'discord.install_no_server':
      return 'Discord did not say which server the bot joined. Start again and pick a server.';
  }
  if (error instanceof HttpErrorResponse && error.status === 401)
    return 'Sign in again, then start adding the bot from the guild settings.';
  if (error instanceof HttpErrorResponse && error.status === 403)
    return 'Only guild admins can connect a Discord server.';
  return 'Connecting the Discord server failed. Please try again from the guild settings.';
}

/** Discord sends the admin here after they add the bot to a server. */
@Component({
  selector: 'rc-discord-install-callback',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<main class="callback">
    <div class="rc-panel">
      <p class="rc-eyebrow">Guild</p>
      <h1 class="rc-heading">Connect Discord server</h1>
      <p class="state" role="status">
        <span
          class="rc-dot"
          [class.rc-dot--busy]="!failed()"
          [class.rc-dot--error]="failed()"
        ></span
        >{{ message() }}
      </p>
      @if (failed()) {
        <a class="btn btn-cta" routerLink="/guilds">Back to your guilds</a>
      }
    </div>
  </main>`,
  styles: `
    .callback {
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: 24px;
    }
    .rc-panel {
      display: grid;
      justify-items: start;
      gap: 14px;
      width: min(100%, 440px);
      background: rgba(24, 28, 33, 0.92);
    }
    .state {
      display: flex;
      align-items: baseline;
      gap: 10px;
      color: var(--text-primary);
      line-height: 1.5;
    }
  `,
})
export class DiscordInstallCallbackComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly guilds = inject(GuildService);
  readonly message = signal('Connecting your Discord server…');
  readonly failed = signal(false);

  constructor() {
    afterNextRender(() => {
      void this.complete();
    });
  }

  private async complete(): Promise<void> {
    const params = this.route.snapshot.queryParamMap;
    const state = params.get('state');
    const code = params.get('code');
    const error = params.get('error');
    // Erase the authorization code before exchanging it, so a reload cannot replay it.
    window.history.replaceState(window.history.state, '', '/discord/install/callback');
    if (!state || (!code && !error)) {
      this.failed.set(true);
      this.message.set('This link is invalid. Start again from the guild settings.');
      return;
    }
    try {
      const result = await firstValueFrom(
        this.guilds.completeDiscordInstall({
          state,
          ...(code ? { code } : {}),
          ...(error ? { error } : {}),
        }),
      );
      await this.router.navigate(['/guilds', result.guild_code, 'settings'], { replaceUrl: true });
    } catch (failure) {
      this.failed.set(true);
      this.message.set(discordInstallError(failure));
    }
  }
}
