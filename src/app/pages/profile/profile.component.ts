import { isPlatformBrowser } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import {
  BattleNetService,
  BattleNetConnection,
  activeSync,
  battleNetError,
} from '../../battlenet.service';
import { ImportStatusComponent } from '../../shared/import-status.component';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  DestroyRef,
  PLATFORM_ID,
  untracked,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { AuthService } from '../../auth/auth.service';
import { discordName } from '../../shared/discord-name';

@Component({
  selector: 'rc-profile',
  imports: [ImportStatusComponent],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileComponent {
  private readonly auth = inject(AuthService);
  private readonly battleNet = inject(BattleNetService);
  private readonly platform = inject(PLATFORM_ID);
  readonly connection = signal<BattleNetConnection | null>(null);
  readonly connectionLoading = signal(false);
  readonly connectionError = signal('');
  private generation = 0;
  private request = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private polls = 0;
  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.generation++;
      clearTimeout(this.timer);
    });
    effect(() => {
      const id = this.user()?.id;
      untracked(() => {
        this.generation++;
        clearTimeout(this.timer);
        this.connection.set(null);
        this.connectionError.set('');
        this.polls = 0;
        if (id && isPlatformBrowser(this.platform)) void this.loadConnection(this.generation);
      });
    });
  }
  private async loadConnection(generation: number): Promise<void> {
    clearTimeout(this.timer);
    const request = ++this.request;
    this.connectionLoading.set(true);
    try {
      const connection = await firstValueFrom(this.battleNet.status());
      if (generation !== this.generation || request !== this.request) return;
      this.connection.set(connection);
      this.connectionError.set('');
      if (activeSync(connection.imports) && this.polls++ < 60)
        this.timer = setTimeout(() => void this.loadConnection(generation), 5000);
    } catch (error) {
      if (generation === this.generation && request === this.request)
        this.connectionError.set(battleNetError(error));
    } finally {
      if (generation === this.generation && request === this.request)
        this.connectionLoading.set(false);
    }
  }
  async refreshCharacters(): Promise<void> {
    if (this.connectionLoading()) return;
    await this.runAction(async () => {
      clearTimeout(this.timer);
      this.request++;
      this.polls = 0;
      const generation = this.generation;
      const connection = await firstValueFrom(this.battleNet.syncCharacters());
      if (generation !== this.generation) return;
      this.connection.set(connection);
      await this.loadConnection(generation);
    }, 'Unable to refresh Battle.net characters. Please try again.');
  }
  async reloadConnection(): Promise<void> {
    clearTimeout(this.timer);
    this.polls = 0;
    await this.loadConnection(this.generation);
  }

  readonly state = this.auth.state;
  readonly user = this.auth.currentUser;
  readonly displayName = computed(
    () =>
      discordName(this.user()?.discord.global_name, this.user()?.discord.username) ??
      'Discord user',
  );
  readonly avatarFailed = linkedSignal({ source: this.user, computation: () => false });
  readonly feedback = linkedSignal({ source: this.user, computation: () => '' });
  readonly pending = signal(false);
  readonly actionError = linkedSignal({ source: this.user, computation: () => '' });

  async connect(provider: 'Battle.net' | 'Warcraft Logs'): Promise<void> {
    if (provider === 'Warcraft Logs') {
      this.feedback.set('Warcraft Logs: Coming soon.');
      return;
    }
    await this.runAction(
      () => this.battleNet.connect(),
      'Unable to start Battle.net authorization. Please try again.',
    );
  }

  async signIn(): Promise<void> {
    await this.runAction(
      () => this.auth.beginDiscordLogin('/profile'),
      'Unable to start Discord sign-in. Please try again.',
    );
  }

  async retry(): Promise<void> {
    await this.runAction(
      () => this.auth.loadSession(),
      'Unable to load your profile. Please try again.',
    );
  }

  private async runAction(action: () => Promise<void>, errorMessage: string): Promise<void> {
    if (this.pending()) return;
    this.pending.set(true);
    this.actionError.set('');
    try {
      await action();
    } catch {
      this.actionError.set(errorMessage);
    } finally {
      this.pending.set(false);
    }
  }
}
