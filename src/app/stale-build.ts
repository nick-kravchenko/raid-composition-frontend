import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID, inject } from '@angular/core';
import { NavigationError } from '@angular/router';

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
