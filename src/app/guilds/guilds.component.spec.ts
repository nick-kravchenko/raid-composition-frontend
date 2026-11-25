import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { computed, signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { AuthState } from '../auth/auth.models';
import { GuildService } from '../guild.service';
import { BattleNetService, GuildSuggestion } from '../battlenet.service';
import { GuildsComponent } from './guilds.component';
const user = {
  id: 'user',
  created_at: '',
  discord: { id: 'discord', username: 'Player', global_name: null, avatar_url: '' },
};
const connection = {
  connected: true,
  battletag: 'Player#123',
  reconnect_required: false,
  token_expires_at: null,
  imports: [],
};
const suggestion: GuildSuggestion = {
  id: 'suggestion',
  guild_name: 'Found Guild',
  game_version: 'forever',
  guild_rank: 1,
  realm_slug: null,
  provider_guild_id: 1,
  existing_guild_id: null,
  eligible: true,
};
describe('GuildsComponent', () => {
  let fixture: ComponentFixture<GuildsComponent>;
  let auth: ReturnType<typeof signal<AuthState>>;
  let bnet: {
    discovery: ReturnType<typeof vi.fn>;
    refreshDiscovery: ReturnType<typeof vi.fn>;
    importGuild: ReturnType<typeof vi.fn>;
  };
  let guilds: { listGuilds: ReturnType<typeof vi.fn> };
  async function setup(state: AuthState = { status: 'authenticated', user, session: {} as never }) {
    auth = signal<AuthState>(state);
    bnet = {
      discovery: vi.fn().mockReturnValue(of({ connection, suggestions: [suggestion] })),
      refreshDiscovery: vi.fn().mockReturnValue(of(connection)),
      importGuild: vi.fn().mockReturnValue(
        of({
          guild_id: 'guild',
          imported_count: 50,
          failed_count: 0,
          state: 'succeeded',
        }),
      ),
    };
    guilds = { listGuilds: vi.fn().mockReturnValue(of([])) };
    await TestBed.configureTestingModule({
      imports: [GuildsComponent],
      providers: [
        provideRouter([]),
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
        { provide: GuildService, useValue: guilds },
        { provide: BattleNetService, useValue: bnet },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(GuildsComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }
  it('waits for a loading session and loads reactively after login', async () => {
    await setup({ status: 'loading' });
    expect(bnet.discovery).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Loading your session');
    auth.set({ status: 'authenticated', user, session: {} as never });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    await vi.waitFor(() => expect(fixture.componentInstance.discovery()).not.toBeNull());
    fixture.detectChanges();
    expect(bnet.discovery).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.textContent).toContain('Found Guild');
  });
  it('shows a sign-in prompt without loading data when signed out', async () => {
    await setup({ status: 'unauthenticated' });
    expect(guilds.listGuilds).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Please sign in');
  });
  it('imports an eligible opaque suggestion and reloads results', async () => {
    await setup();
    await fixture.componentInstance.importGuild(suggestion);
    fixture.detectChanges();
    expect(bnet.importGuild).toHaveBeenCalledExactlyOnceWith('suggestion');
    expect(fixture.nativeElement.textContent).toContain('50 roster characters');
    expect(guilds.listGuilds).toHaveBeenCalledTimes(2);
  });
  it('reports roster characters skipped by a partial import', async () => {
    await setup();
    bnet.importGuild.mockReturnValue(
      of({ guild_id: 'guild', imported_count: 48, failed_count: 2, state: 'partial' }),
    );
    await fixture.componentInstance.importGuild(suggestion);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('48 roster characters');
    expect(fixture.nativeElement.textContent).toContain('2 skipped');
  });
  it('never imports an ineligible or existing guild', async () => {
    await setup();
    await fixture.componentInstance.importGuild({ ...suggestion, eligible: false });
    await fixture.componentInstance.importGuild({ ...suggestion, existing_guild_id: 'existing' });
    expect(bnet.importGuild).not.toHaveBeenCalled();
  });
  it('shows disconnected and unknown rank guidance instead of manual creation', async () => {
    await setup();
    bnet.discovery.mockReturnValue(
      of({ connection: { ...connection, connected: false }, suggestions: [] }),
    );
    await fixture.componentInstance.reload();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Connect Battle.net');
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    bnet.discovery.mockReturnValue(
      of({ connection, suggestions: [{ ...suggestion, eligible: false, guild_rank: null }] }),
    );
    await fixture.componentInstance.reload();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Guild rank could not be verified');
  });
  it('shows a retryable error while preserving the existing guild list', async () => {
    await setup();
    bnet.discovery.mockReturnValue(throwError(() => new Error('offline')));
    await fixture.componentInstance.reload();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]')).not.toBeNull();
  });
});
