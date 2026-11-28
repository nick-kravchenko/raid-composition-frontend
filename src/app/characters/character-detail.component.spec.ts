import { HttpErrorResponse } from '@angular/common/http';
import { PLATFORM_ID, computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { AuthState, SafeUser } from '../auth/auth.models';
import { AuthService } from '../auth/auth.service';
import { BisService } from '../bis/bis-data';
import { CharacterService } from '../character.service';
import { CharacterDetail } from '../guild.models';
import { CharacterDetailComponent, parseColor } from './character-detail.component';

const user: SafeUser = {
  id: 'user-1',
  created_at: '2026-05-01T00:00:00Z',
  discord: { id: 'd', username: 'raider', global_name: 'Raider', avatar_url: '' },
};
const signedIn: AuthState = { status: 'authenticated', user, session: {} as never };
const fresh = new Date().toISOString();

const character = (overrides: Partial<CharacterDetail> = {}): CharacterDetail => ({
  id: 'char-1',
  guild_id: 'guild-1',
  game_version: 'classicann',
  user_id: 'user-1',
  player_name: null,
  owner: null,
  can_manage: true,
  name: 'Kravá',
  region: 'eu',
  server: 'Spineshatter',
  class: 'warrior',
  race: 'Orc',
  spec: 'Fury',
  role: 'melee',
  rank: 'main',
  created_at: '2026-05-01T00:00:00Z',
  updated_at: '2026-05-01T00:00:00Z',
  deleted_at: null,
  battlenet: {
    avatar_url: 'https://render.example.test/avatar.jpg',
    race_name: 'Orc',
    class_name: 'Warrior',
    level: 70,
    equipped_item_level: 141,
    active_spec_name: 'Fury',
    faction: 'horde',
    equipment: [
      {
        slot: 'head',
        id: 32235,
        name: 'Cursed Vision of Sargeras',
        quality: 'epic',
        item_level: null,
        enchant_id: 3003,
        gem_ids: [32409, 28363],
        set_item_ids: [],
      },
      {
        slot: 'finger_2',
        id: 1,
        name: 'Plain Ring',
        quality: 'rare',
        item_level: null,
        enchant_id: null,
        gem_ids: [],
        set_item_ids: [],
      },
    ],
    error: null,
    fetched_at: fresh,
  },
  warcraftlogs: {
    warcraftlogs_character_id: 99,
    rankings: {
      version: 2,
      metric: 'dps',
      raids: [
        {
          key: 'bt',
          name: 'Black Temple',
          ranked: true,
          rows: [
            {
              kind: 'bosses',
              rank_percent: 94.2,
              best_amount: 2012.8,
              median_percent: 66.3,
              total_kills: 11,
            },
            {
              kind: 'bosses_trash',
              rank_percent: 89.9,
              best_amount: 1078,
              median_percent: 78.4,
              total_kills: 11,
            },
          ],
        },
        { key: 'barrow', name: 'Barrow Deeps', ranked: false, rows: [] },
      ],
    },
    best_performance_average: 96.2,
    median_performance_average: 87,
    total_kills: 11,
    partial: false,
    error: null,
    fetched_at: fresh,
  },
  ...overrides,
});

describe('CharacterDetailComponent', () => {
  let service: {
    getCharacter: ReturnType<typeof vi.fn>;
    refreshBattleNet: ReturnType<typeof vi.fn>;
    refreshWarcraftLogs: ReturnType<typeof vi.fn>;
  };

  async function open(detail: CharacterDetail, auth: AuthState = signedIn, refreshLogs = of(null)) {
    const state = signal(auth);
    service = {
      getCharacter: vi.fn().mockReturnValue(of(detail)),
      refreshBattleNet: vi.fn().mockReturnValue(of(null)),
      refreshWarcraftLogs: vi.fn().mockReturnValue(refreshLogs),
    };
    TestBed.configureTestingModule({
      imports: [CharacterDetailComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            state: state.asReadonly(),
            currentUser: computed(() => {
              const s = state();
              return s.status === 'authenticated' ? s.user : null;
            }),
          },
        },
        { provide: CharacterService, useValue: service },
        {
          provide: BisService,
          useValue: {
            list: () =>
              of([{ slot: 'head', item: { id: 32235, name: 'Cursed Vision', source: '' } }]),
          },
        },
        { provide: PLATFORM_ID, useValue: 'browser' },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: { get: (key: string) => (key === 'id' ? 'char-1' : null) } },
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(CharacterDetailComponent);
    fixture.detectChanges();
    // The page loads in ngOnInit, which the fixture does not wait for.
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('lays worn gear out on the sheet with enchants, gems and BiS marks', async () => {
    const el = await open(character());

    const head = el.querySelector<HTMLAnchorElement>('a[aria-label^="Head:"]')!;
    expect(head.href).toBe('https://www.wowhead.com/tbc/item=32235&ench=3003&gems=32409:28363');
    expect(head.parentElement!.textContent).toContain('BiS');
    expect(el.querySelector('a[aria-label^="Finger:"]')!.parentElement!.textContent).not.toContain(
      'BiS',
    );
    expect(el.querySelector('[title="Neck (empty)"]')).not.toBeNull();
    expect(el.textContent!.replace(/\s+/g, ' ')).toContain('Level 70 Orc Warrior');
    expect(el.textContent).toContain('Item level 141');
  });

  it('shows each raid on bosses and with trash, coloured like Warcraft Logs', async () => {
    const el = await open(character());

    expect(el.querySelector('.logs-best-value')!.textContent!.trim()).toBe('96.2');
    const rows = [...el.querySelectorAll('.logs-table tbody tr')].map((tr) =>
      [...tr.children].map((cell) => cell.textContent!.trim()),
    );
    expect(rows).toEqual([
      ['Black Temple bosses', '94.2', '2,012.8', '66.3', '11'],
      ['Black Temple bosses + trash', '89.9', '1,078.0', '78.4', '11'],
      ['Barrow Deeps', 'Not ranked on Warcraft Logs yet'],
    ]);
    const best = el.querySelector('.logs-table tbody tr td')!;
    expect(best.className).toContain('parse-purple');
    // Fresh data is not fetched again.
    expect(service.refreshBattleNet).not.toHaveBeenCalled();
    expect(service.refreshWarcraftLogs).not.toHaveBeenCalled();
  });

  it('fetches gear and logs that are missing or old when the page opens', async () => {
    await open(character({ battlenet: null, warcraftlogs: null }));

    expect(service.refreshBattleNet).toHaveBeenCalledWith('char-1');
    expect(service.refreshWarcraftLogs).toHaveBeenCalledWith('char-1');
  });

  it('points Forever characters without a guild link to guild settings', async () => {
    const missing = new HttpErrorResponse({
      status: 409,
      error: { error: { code: 'warcraftlogs.guild_link_missing' } },
    });
    const el = await open(
      character({ game_version: 'forever', warcraftlogs: null }),
      signedIn,
      throwError(() => missing),
    );

    expect(el.querySelector('a[href="/guilds/guild-1/settings"]')).not.toBeNull();
  });

  it('asks to sign in without loading anything', async () => {
    const el = await open(character(), { status: 'unauthenticated' });

    expect(el.textContent).toContain('Please sign in');
    expect(service.getCharacter).not.toHaveBeenCalled();
  });

  it('colours parses as Warcraft Logs does', () => {
    expect([null, 10, 30, 60, 80, 96, 99.5, 100].map(parseColor)).toEqual([
      'parse-none',
      'parse-gray',
      'parse-green',
      'parse-blue',
      'parse-purple',
      'parse-orange',
      'parse-pink',
      'parse-gold',
    ]);
  });
});
