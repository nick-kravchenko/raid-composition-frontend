import { buildOf, isStaleChunkError, reloadForStaleChunk } from './stale-build';

describe('stale build recovery', () => {
  it('recognises chunk load failures in each browser', () => {
    for (const message of [
      'Failed to fetch dynamically imported module: https://raid.mini.local/chunk-DY7v8k9q.js',
      'error loading dynamically imported module: https://raid.mini.local/chunk-a.js',
      'Importing a module script failed.',
    ]) {
      expect(isStaleChunkError(new TypeError(message))).toBe(true);
    }
    expect(isStaleChunkError(new Error('Http failure response: 500'))).toBe(false);
  });

  it('reloads the target once and not again moments later', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
    };
    const load = vi.fn();

    expect(reloadForStaleChunk('/guilds/g/compositions', storage, load, 1_000)).toBe(true);
    expect(reloadForStaleChunk('/guilds/g/compositions', storage, load, 5_000)).toBe(false);
    expect(reloadForStaleChunk('/guilds/g/compositions', storage, load, 20_000)).toBe(true);
    expect(reloadForStaleChunk('/guilds/g/characters', storage, load, 20_500)).toBe(true);
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('reads the build from the entry script a page loads', () => {
    expect(buildOf('<script src="main-QDFKSYZF.js" type="module"></script>')).toBe(
      'main-QDFKSYZF.js',
    );
    expect(buildOf('<script src="main.js" type="module"></script>')).toBeNull();
  });
});
