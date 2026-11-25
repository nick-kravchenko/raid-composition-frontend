import { ChangeDetectionStrategy, Component, afterNextRender, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { BattleNetService, battleNetError } from '../battlenet.service';
@Component({
  selector: 'rc-battlenet-callback',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<main class="callback">
    <div class="rc-panel">
      <p class="rc-eyebrow">Account</p>
      <h1 class="rc-heading">Connect Battle.net</h1>
      <p class="state" role="status">
        <span
          class="rc-dot"
          [class.rc-dot--busy]="!failed()"
          [class.rc-dot--error]="failed()"
        ></span
        >{{ message() }}
      </p>
      @if (failed()) {
        <a class="btn btn-cta" routerLink="/profile">Back to your profile</a>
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
export class BattleNetCallbackComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly battleNet = inject(BattleNetService);
  readonly message = signal('Finishing your Battle.net connection…');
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
    // Erase authorization material before exchange; reload cannot accidentally replay it.
    window.history.replaceState(window.history.state, '', '/auth/battlenet/callback');
    if (!state || (!code && !error)) {
      this.failed.set(true);
      this.message.set(
        'This connection link is invalid. Start connecting again from your profile.',
      );
      return;
    }
    try {
      await firstValueFrom(
        this.battleNet.callback({ state, ...(code ? { code } : {}), ...(error ? { error } : {}) }),
      );
      await this.router.navigate(['/profile'], { replaceUrl: true });
    } catch (failure) {
      this.failed.set(true);
      this.message.set(
        error
          ? 'Battle.net connection was cancelled. You can try again from your profile.'
          : battleNetError(failure),
      );
    }
  }
}
