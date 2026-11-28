import {
  DestroyRef,
  Injectable,
  Signal,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

export const APP_NAME = 'RaidComp';
const SEPARATOR = ' · ';

/**
 * The browser tab's title, most specific part first: "Karazhan · Assignments · The Mighty · RaidComp".
 *
 * The route names the page; the guild shell adds the guild, and a page that loads a named thing,
 * such as a composition or character, puts its name in front once it knows it.
 */
@Injectable({ providedIn: 'root' })
export class PageTitle {
  private readonly title = inject(Title);
  readonly page = signal<string | null>(null);
  readonly guild = signal<string | null>(null);
  readonly detail = signal<string | null>(null);

  readonly full = computed(() => {
    const parts = [this.detail(), this.page(), this.guild(), APP_NAME].filter(
      (part): part is string => !!part?.trim(),
    );
    // "Characters · Characters" reads as a stutter; keep each part once.
    return [...new Set(parts)].join(SEPARATOR);
  });

  constructor() {
    effect(() => this.title.setTitle(this.full()));
  }

  /**
   * Puts the name `source` gives in front while the calling component lives. Call it from a
   * component's constructor.
   */
  showDetail(source: Signal<string | null | undefined>): void {
    const ref = inject(DestroyRef);
    const tracking = effect(() => {
      const value = source() ?? null;
      untracked(() => this.detail.set(value));
    });
    ref.onDestroy(() => {
      tracking.destroy();
      this.detail.set(null);
    });
  }

  /** Same as `showDetail`, for the guild the page belongs to. */
  showGuild(source: Signal<string | null | undefined>): void {
    const ref = inject(DestroyRef);
    const tracking = effect(() => {
      const value = source() ?? null;
      untracked(() => this.guild.set(value));
    });
    ref.onDestroy(() => {
      tracking.destroy();
      this.guild.set(null);
    });
  }
}

/** Takes each route's `title` as the page part of the tab title. */
@Injectable()
export class AppTitleStrategy extends TitleStrategy {
  private readonly pageTitle = inject(PageTitle);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.pageTitle.page.set(this.buildTitle(snapshot) ?? null);
  }
}
