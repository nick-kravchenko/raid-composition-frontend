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

  async function open(url: string, state: AuthState, getGuild = of(guild('raider'))) {
    const auth = signal(state);
    guildService = {
      resolveGuild: vi.fn().mockReturnValue(getGuild),
      listMembers: vi.fn().mockReturnValue(of([])),
      listCharacters: vi.fn().mockReturnValue(of([])),
    };
    compositions = { list: vi.fn().mockReturnValue(of([])) };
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
        { provide: BattleNetService, useValue: { guildStatus: () => of({ imports: [] }) } },
      ],
    });
    const harness = await RouterTestingHarness.create(url);
    await harness.fixture.whenStable();
    harness.detectChanges();
    return harness;
  }

  const signedIn: AuthState = { status: 'authenticated', user, session: {} as never };

  it('opens the Characters tab by default and switches to Compositions', async () => {
    const harness = await open('/guilds/guild-1', signedIn);
    const el = harness.routeNativeElement!;

    expect(TestBed.inject(Router).url).toBe('/guilds/guild-1/characters');
    expect(el.textContent).toContain('The Mighty');
    expect(el.textContent).toContain('WoW Forever');
    expect(el.querySelector('rc-guild-characters')).not.toBeNull();
    expect(el.querySelector('a[aria-current=page]')?.textContent).toBe('Characters');
    expect(guildService.resolveGuild).toHaveBeenCalledExactlyOnceWith('guild-1');
    expect(guildService.listCharacters).toHaveBeenCalledWith('guild-1');

    await harness.navigateByUrl('/guilds/guild-1/compositions');
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(el.querySelector('rc-guild-characters')).toBeNull();
    expect(el.querySelector('rc-composition-list')).not.toBeNull();
    expect(el.querySelector('a[aria-current=page]')?.textContent).toBe('Compositions');
    expect(compositions.list).toHaveBeenCalledWith('guild-1');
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

  it('shows applicants a pending message instead of the tabs', async () => {
    const harness = await open('/guilds/guild-1/compositions', signedIn, of(guild('applicant')));
    const el = harness.routeNativeElement!;

    expect(el.textContent).toContain('The Mighty');
    expect(el.textContent).toContain('Your application is pending');
    expect(el.querySelector('nav[aria-label="Guild sections"]')).toBeNull();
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
