import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { NavigationError, NavigationStart, Router } from '@angular/router';

const RELOAD_KEY = 'rc.staleBuildReload';
const RELOAD_WINDOW_MS = 10_000;

/**
 * A page still running the previous build asks for lazy chunks that a deploy has removed. Browsers
 * word the failure differently: Chrome, Firefox and Safari in that order.
 */
export function isStaleChunkError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i.test(
    message,
  );
}

/**
 * Loads the target page in full, which fetches the current build. Gives up if the same page was
 * reloaded moments ago, so a chunk that is really missing cannot loop.
 */
export function reloadForStaleChunk(
  url: string,
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  load: (url: string) => void,
  now = Date.now(),
): boolean {
  const last = JSON.parse(storage.getItem(RELOAD_KEY) ?? 'null') as {
    url: string;
    at: number;
  } | null;
  if (last?.url === url && now - last.at < RELOAD_WINDOW_MS) return false;
  storage.setItem(RELOAD_KEY, JSON.stringify({ url, at: now }));
  load(url);
  return true;
}

/** For `withNavigationErrorHandler`: recovers a navigation that failed on a removed chunk. */
export function handleStaleBuild(error: NavigationError): void {
  if (!isPlatformBrowser(inject(PLATFORM_ID)) || !isStaleChunkError(error.error)) return;
  reloadForStaleChunk(error.url, sessionStorage, (url) => location.assign(url));
}

const CHECK_EVERY_MS = 5 * 60_000;

/** The hashed entry script a page of the app loads, which changes with every build. */
export function buildOf(html: string): string | null {
  return /main-[\w-]+\.js/.exec(html)?.[0] ?? null;
}

/**
 * A tab left open across a deploy keeps running the old build, whose API calls and chunks the new
 * deploy may no longer serve. When the tab comes back into view after a while, this checks for a
 * newer build, and the next navigation then loads the page in full instead of in place.
 */
@Injectable({ providedIn: 'root' })
export class NewBuildWatcher {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private lastCheck = Date.now();
  private outdated = false;

  start(): void {
    const window = this.document.defaultView;
    if (!this.browser || !window) return;
    const current = buildOf(
      this.document.querySelector('script[src*="main-"]')?.getAttribute('src') ?? '',
    );
    if (!current) return; // Development builds are not hashed.

    const check = async () => {
      if (this.outdated || this.document.visibilityState !== 'visible') return;
      if (Date.now() - this.lastCheck < CHECK_EVERY_MS) return;
      this.lastCheck = Date.now();
      try {
        const response = await fetch('/index.csr.html', { cache: 'no-store' });
        const latest = response.ok ? buildOf(await response.text()) : null;
        this.outdated = latest !== null && latest !== current;
      } catch {
        // Offline: try again when the tab is next shown.
        this.lastCheck = 0;
      }
    };
    this.document.addEventListener('visibilitychange', () => void check());
    window.addEventListener('online', () => void check());
    window.addEventListener('focus', () => void check());

    this.router.events.subscribe((event) => {
      if (this.outdated && event instanceof NavigationStart) window.location.assign(event.url);
    });
  }
}
