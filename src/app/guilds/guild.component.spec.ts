import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';

import { AuthState, SafeUser } from '../auth/auth.models';
import { AuthService } from '../auth/auth.service';
import { BattleNetService } from '../battlenet.service';
import { CompositionListComponent } from '../compositions/composition-list.component';
import { CompositionService } from '../compositions/composition.service';
import { Guild } from '../guild.models';
import { GuildService } from '../guild.service';
import { GuildCharactersComponent } from './guild-characters.component';
import { GuildComponent } from './guild.component';
import { GuildSelectionService } from './guild-selection.service';

const user: SafeUser = {
  id: 'user-1',
  created_at: '2026-05-01T00:00:00Z',
  discord: { id: 'd', username: 'raider', global_name: 'Raider', avatar_url: '' },
};

const guild = (role: Guild['membership_role']): Guild => ({
  id: 'guild-1',
  code: 'guild-1',
  name: 'The Mighty',
  realm: 'Silvermoon',
  region: 'eu',
  faction: 'alliance',
  created_at: '2026-05-01T00:00:00Z',
  updated_at: '2026-05-01T00:00:00Z',
  deleted_at: null,
  membership_role: role,
  game_versions: ['forever'],
});

describe('GuildComponent', () => {
  let guildService: Pick<GuildService, 'resolveGuild' | 'listMembers' | 'listCharacters'>;
  let compositions: Pick<CompositionService, 'list'>;
  let selection: { select: ReturnType<typeof vi.fn> };

  async function open(url: string, state: AuthState, getGuild = of(guild('raider'))) {
    const auth = signal(state);
    guildService = {
      resolveGuild: vi.fn().mockReturnValue(getGuild),
      listMembers: vi.fn().mockReturnValue(of([])),
      listCharacters: vi.fn().mockReturnValue(of([])),
    };
    compositions = {
      list: vi.fn().mockReturnValue(
        of([{ id: 'c', number: 1, name: 'Raid', game_version: 'forever', raid_size: 25, raids: [] }]),
      ),
    };
    selection = { select: vi.fn().mockResolvedValue(undefined) };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: 'guilds/:id',
            component: GuildComponent,
            children: [
              { path: '', pathMatch: 'full', redirectTo: 'characters' },
              { path: 'characters', component: GuildCharactersComponent },
              { path: 'compositions', component: CompositionListComponent },
              {
                path: 'assignments',
                data: { section: 'assignments' },
                component: CompositionListComponent,
              },
            ],
          },
        ]),
        {
          provide: AuthService,
          useValue: {
            state: auth.asReadonly(),
            currentUser: computed(() => {
              const s = auth();
              return s.status === 'authenticated' ? s.user : null;
            }),
          },
        },
        { provide: GuildService, useValue: guildService },
        { provide: CompositionService, useValue: compositions },
        { provide: GuildSelectionService, useValue: selection },
        { provide: BattleNetService, useValue: { guildStatus: () => of({ imports: [] }) } },
      ],
    });
    const harness = await RouterTestingHarness.create(url);
    await harness.fixture.whenStable();
    harness.detectChanges();
    return harness;
  }

  const signedIn: AuthState = { status: 'authenticated', user, session: {} as never };

  it('opens Characters by default, loads the guild once and remembers it', async () => {
    const harness = await open('/guilds/guild-1', signedIn);
    const el = harness.routeNativeElement!;

    expect(TestBed.inject(Router).url).toBe('/guilds/guild-1/characters');
    expect(el.querySelector('rc-guild-characters')).not.toBeNull();
    expect(guildService.resolveGuild).toHaveBeenCalledExactlyOnceWith('guild-1');
    expect(selection.select).toHaveBeenCalledExactlyOnceWith(guild('raider'));
    expect(guildService.listCharacters).toHaveBeenCalledWith('guild-1');

    await harness.navigateByUrl('/guilds/guild-1/compositions');
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(el.querySelector('rc-guild-characters')).toBeNull();
    expect(el.querySelector('rc-composition-list')).not.toBeNull();
    expect(el.querySelector('form')).toBeNull(); // raiders cannot create
    expect(el.querySelector('a[href="/guilds/guild-1/compositions/1"]')).not.toBeNull();
    expect(compositions.list).toHaveBeenCalledWith('guild-1');

    await harness.navigateByUrl('/guilds/guild-1/assignments');
    await harness.fixture.whenStable();
    harness.detectChanges();
    // Assignments lists the same compositions, linking to their assignments only.
    expect(el.querySelector('a[href="/guilds/guild-1/assignments/1"]')).not.toBeNull();
    expect(el.querySelector('a[href="/guilds/guild-1/compositions/1"]')).toBeNull();
    // The guild is loaded once for both tabs.
    expect(guildService.resolveGuild).toHaveBeenCalledTimes(1);
  });

  it('settles an older id link on the guild code', async () => {
    const id = 'b37e1fc5-d79a-4a74-823a-faae53e519a2';
    const harness = await open(
      `/guilds/${id}/compositions`,
      signedIn,
      of({ ...guild('raider'), id, code: 'x7kp2q' }),
    );
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/guilds/x7kp2q/compositions');
    expect(guildService.resolveGuild).toHaveBeenCalledExactlyOnceWith(id);
  });

  it('asks to sign in without loading anything', async () => {
    const harness = await open('/guilds/guild-1', { status: 'unauthenticated' });

    expect(harness.routeNativeElement!.textContent).toContain(
      'Please sign in to view guild details.',
    );
    expect(guildService.resolveGuild).not.toHaveBeenCalled();
  });

  it('shows applicants a pending message instead of the guild pages', async () => {
    const harness = await open('/guilds/guild-1/compositions', signedIn, of(guild('applicant')));
    const el = harness.routeNativeElement!;

    expect(el.textContent).toContain('Your application is pending');
    expect(el.querySelector('rc-composition-list')).toBeNull();
    expect(guildService.listMembers).not.toHaveBeenCalled();
    expect(compositions.list).not.toHaveBeenCalled();
  });

  it('reports a guild that fails to load', async () => {
    const harness = await open(
      '/guilds/guild-1',
      signedIn,
      throwError(() => new Error('offline')),
    );

    expect(harness.routeNativeElement!.textContent).toContain('Failed to load guild.');
    expect(guildService.listCharacters).not.toHaveBeenCalled();
  });
});
