import { BattleNetService } from '../battlenet.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ActivatedRoute } from '@angular/router';
import { computed, signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';

import { AuthService } from '../auth/auth.service';
import { AuthState, SafeUser } from '../auth/auth.models';
import { GuildService } from '../guild.service';
import { Character, Guild, GuildMember, GuildInvite } from '../guild.models';
import { GuildDetailComponent } from './guild-detail.component';

const stubUser: SafeUser = {
  id: 'user-1',
  created_at: '2026-05-01T00:00:00Z',
  discord: {
    id: 'discord-1',
    username: 'raider',
    global_name: 'Raid Leader',
    avatar_url: 'https://cdn.example.test/avatar.png',
  },
};

function makeGuild(role: Guild['membership_role']): Guild {
  return {
    id: 'guild-1',
    name: 'The Mighty',
    realm: 'Silvermoon',
    region: 'eu',
    faction: 'alliance',
    invite_url: 'http://localhost:4200/guild-invites/stub-code',
    created_at: '2026-05-01T00:00:00Z',
    updated_at: '2026-05-01T00:00:00Z',
    deleted_at: null,
    membership_role: role,
  };
}

const stubMember: GuildMember = {
  user_id: 'user-2',
  role: 'applicant',
  discord: {
    id: 'discord-2',
    username: 'applicant_user',
    global_name: 'Applicant',
    avatar_url: 'https://cdn.example.test/avatar2.png',
  },
  created_at: '2026-05-01T00:00:00Z',
  updated_at: '2026-05-01T00:00:00Z',
};

const stubInvite: GuildInvite = { guild_id: 'guild-1', code: 'abc123' };

function makeCharacter(id: string, cls: string, spec: string): Character {
  return {
    id,
    guild_id: 'guild-1',
    game_version: 'classicann',
    user_id: 'user-1',
    player_name: null,
    owner: null,
    can_manage: false,
    name: `Char-${id}`,
    region: 'eu',
    server: 'silvermoon',
    class: cls,
    race: 'Human',
    spec,
    role: 'melee',
    rank: 'main',
    created_at: '2026-05-01T00:00:00Z',
    updated_at: '2026-05-01T00:00:00Z',
    deleted_at: null,
  };
}

describe('GuildDetailComponent', () => {
  let fixture: ComponentFixture<GuildDetailComponent>;
  let component: GuildDetailComponent;
  let authState: ReturnType<typeof signal<AuthState>>;
  let guildService: Pick<
    GuildService,
    'getGuild' | 'listMembers' | 'listCharacters' | 'createInvite' | 'promoteMember'
  >;

  function buildAuthService(state: ReturnType<typeof signal<AuthState>>) {
    return {
      state: state.asReadonly(),
      currentUser: computed(() => {
        const s = state();
        return s.status === 'authenticated' ? s.user : null;
      }),
    };
  }

  function setupModule(
    initialAuthState: AuthState,
    guildRole: Guild['membership_role'] = 'raider',
    members: GuildMember[] = [stubMember],
    characters: Character[] = [],
  ): void {
    authState = signal<AuthState>(initialAuthState);
    guildService = {
      getGuild: vi.fn().mockReturnValue(of(makeGuild(guildRole))),
      listMembers: vi.fn().mockReturnValue(of(members)),
      listCharacters: vi.fn().mockReturnValue(of(characters)),
      createInvite: vi.fn().mockReturnValue(of(stubInvite)),
      promoteMember: vi.fn().mockReturnValue(of({ ...stubMember, role: 'raider' as const })),
    };

    TestBed.configureTestingModule({
      imports: [GuildDetailComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: buildAuthService(authState) },
        { provide: GuildService, useValue: guildService },
        {
          provide: BattleNetService,
          useValue: {
            guildStatus: vi.fn().mockReturnValue(of({ imports: [] })),
            syncGuild: vi.fn().mockReturnValue(of({ imports: [] })),
          },
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: { get: (key: string) => (key === 'id' ? 'guild-1' : null) } },
          },
        },
      ],
    });
  }

  async function createComponent(): Promise<void> {
    await TestBed.compileComponents();
    fixture = TestBed.createComponent(GuildDetailComponent);
    component = fixture.componentInstance;
  }

  it('unauthenticated state shows auth message, no API calls', async () => {
    setupModule({ status: 'unauthenticated' });
    await createComponent();

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Please sign in to view guild details.');
    expect(guildService.getGuild).not.toHaveBeenCalled();
    expect(guildService.listMembers).not.toHaveBeenCalled();
    expect(guildService.listCharacters).not.toHaveBeenCalled();
  });

  it('shows only the selected game version and keeps them apart', async () => {
    setupModule(
      { status: 'authenticated', user: stubUser, session: {} as never },
      'raider',
      [],
      [
        makeCharacter('tbc', 'warrior', 'Fury'),
        { ...makeCharacter('frv', 'mage', 'Fire'), game_version: 'forever' },
      ],
    );
    await createComponent();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('[role=tab]')).toHaveLength(2);
    expect(fixture.nativeElement.textContent).toContain('Char-tbc');
    expect(fixture.nativeElement.textContent).not.toContain('Char-frv');

    component.gameVersion.set('forever');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Char-frv');
    expect(fixture.nativeElement.textContent).not.toContain('Char-tbc');
  });

  it('leaders see verified ownership as text and cannot manually bind roster characters', async () => {
    const unbound = {
      ...makeCharacter('c1', 'warrior', 'Fury'),
      user_id: null,
      player_name: 'Lazykit',
      guild_rank: 1,
    };
    setupModule(
      { status: 'authenticated', user: stubUser, session: {} as never },
      'officer',
      [],
      [unbound],
    );
    await createComponent();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.guild-detail-character-owner')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Lazykit');
    expect(fixture.nativeElement.textContent).toContain('In-game guild rank: Rank 2');
    expect(fixture.nativeElement.textContent).not.toContain('Add character');
  });

  describe('releasing an owner', () => {
    const bound = { ...makeCharacter('c1', 'warrior', 'Fury'), can_release_owner: true };
    const verified = { ...makeCharacter('c2', 'mage', 'Fire'), can_release_owner: false };
    const releaseButtons = () =>
      [...fixture.nativeElement.querySelectorAll('button')].filter((b: HTMLButtonElement) =>
        b.textContent?.includes('Release owner'),
      ) as HTMLButtonElement[];

    async function setupRelease(release: ReturnType<typeof vi.fn>): Promise<void> {
      setupModule(
        { status: 'authenticated', user: stubUser, session: {} as never },
        'officer',
        [],
        [bound, verified],
      );
      Object.assign(guildService, { releaseOwner: release });
      await createComponent();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    }

    afterEach(() => vi.restoreAllMocks());

    it('is offered only for bindings the server allows and updates the row', async () => {
      const release = vi
        .fn()
        .mockReturnValue(of({ ...bound, user_id: null, can_release_owner: false }));
      await setupRelease(release);
      expect(releaseButtons()).toHaveLength(1);
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      releaseButtons()[0].click();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(release).toHaveBeenCalledExactlyOnceWith('c1');
      expect(releaseButtons()).toHaveLength(0);
    });

    it('does nothing unless confirmed', async () => {
      const release = vi.fn();
      await setupRelease(release);
      vi.spyOn(window, 'confirm').mockReturnValue(false);
      await component.onReleaseOwner(bound);
      expect(release).not.toHaveBeenCalled();
    });

    it('explains that verified ownership cannot be released', async () => {
      await setupRelease(
        vi.fn().mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 }))),
      );
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      await component.onReleaseOwner(bound);
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('Battle.net verified this owner');
      expect(component.releasingCharacterId()).toBeNull();
    });
  });

  it('clears cached roster and management state if synchronization revokes guild access', async () => {
    setupModule(
      { status: 'authenticated', user: stubUser, session: {} as never },
      'admin',
      [],
      [makeCharacter('c1', 'warrior', 'Fury')],
    );
    await createComponent();
    fixture.detectChanges();
    await fixture.whenStable();
    const bnet = TestBed.inject(BattleNetService);
    vi.mocked(bnet.guildStatus).mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 403 })),
    );
    await component.refreshRoster();
    fixture.detectChanges();
    expect(component.guild()).toBeNull();
    expect(component.characters()).toEqual([]);
    expect(component.members()).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('access changed');
  });

  it('raiders see the owner as text instead of the bind control', async () => {
    const unbound = {
      ...makeCharacter('c1', 'warrior', 'Fury'),
      user_id: null,
      player_name: 'Lazykit',
    };
    setupModule(
      { status: 'authenticated', user: stubUser, session: {} as never },
      'raider',
      [],
      [unbound],
    );
    await createComponent();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.guild-detail-character-owner')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Lazykit');
  });

  it('applicant sees a pending message and the roster is not requested', async () => {
    setupModule({ status: 'authenticated', user: stubUser, session: {} as never }, 'applicant');
    await createComponent();

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('The Mighty');
    expect(text).toContain('Your application is pending');
    expect(text).not.toContain('Members');
    expect(text).not.toContain('Characters');
    expect(component.loadError()).toBeNull();
    expect(guildService.listMembers).not.toHaveBeenCalled();
    expect(guildService.listCharacters).not.toHaveBeenCalled();
  });

  it('non-admin membership role hides Generate Invite button and promotion buttons', async () => {
    setupModule({ status: 'authenticated', user: stubUser, session: {} as never }, 'raider', [
      stubMember,
    ]);
    await createComponent();

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    // The Generate Invite button should not be present (only shown for admin)
    // Check that no button with "Generate Invite" text exists
    const allButtons: NodeListOf<HTMLButtonElement> =
      fixture.nativeElement.querySelectorAll('button');
    const generateInviteBtn = Array.from(allButtons).find((b) =>
      b.textContent?.includes('Generate Invite'),
    );
    expect(generateInviteBtn).toBeUndefined();

    const promoteBtn = Array.from(allButtons).find((b) => b.textContent?.includes('Promote'));
    expect(promoteBtn).toBeUndefined();
  });

  it('admin membership role shows Generate Invite button', async () => {
    setupModule({ status: 'authenticated', user: stubUser, session: {} as never }, 'admin', []);
    await createComponent();

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const allButtons: NodeListOf<HTMLButtonElement> =
      fixture.nativeElement.querySelectorAll('button');
    const inviteBtn = Array.from(allButtons).find((b) => b.textContent?.trim().includes('Invite'));
    expect(inviteBtn).toBeDefined();
  });

  it('onGenerateInvite calls createInvite and sets inviteUrl', async () => {
    setupModule({ status: 'authenticated', user: stubUser, session: {} as never }, 'admin', []);
    await createComponent();

    fixture.detectChanges();
    await fixture.whenStable();

    await component.onGenerateInvite();
    fixture.detectChanges();

    expect(guildService.createInvite).toHaveBeenCalledWith('guild-1');
    expect(component.inviteUrl()).toContain('abc123');
  });

  it('onPromoteMember calls promoteMember and updates the member role in the signal', async () => {
    setupModule({ status: 'authenticated', user: stubUser, session: {} as never }, 'admin', [
      stubMember,
    ]);
    await createComponent();

    fixture.detectChanges();
    await fixture.whenStable();

    await component.onPromoteMember('user-2', 'raider');
    fixture.detectChanges();

    expect(guildService.promoteMember).toHaveBeenCalledWith('guild-1', 'user-2', 'raider');
    const updatedMember = component.members().find((m) => m.user_id === 'user-2');
    expect(updatedMember?.role).toBe('raider');
  });

  it('groupedByClass returns empty array when characters signal is empty', async () => {
    setupModule(
      { status: 'authenticated', user: stubUser, session: {} as never },
      'raider',
      [],
      [],
    );
    await createComponent();

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.groupedByClass()).toEqual([]);
  });

  it('groupedByClass groups by class, sorts groups alphabetically, sorts specs within groups alphabetically', async () => {
    const chars: Character[] = [
      makeCharacter('c1', 'Warrior', 'Protection'),
      makeCharacter('c2', 'Warrior', 'Arms'),
      makeCharacter('c3', 'Druid', 'Restoration'),
      makeCharacter('c4', 'Druid', 'Balance'),
    ];
    setupModule(
      { status: 'authenticated', user: stubUser, session: {} as never },
      'raider',
      [],
      chars,
    );
    await createComponent();

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const groups = component.groupedByClass();
    expect(groups.map((g) => g.className)).toEqual(['Druid', 'Warrior']);
    expect(groups[0].characters.map((c) => c.spec)).toEqual(['Balance', 'Restoration']);
    expect(groups[1].characters.map((c) => c.spec)).toEqual(['Arms', 'Protection']);
  });

  it('ngOnInit calls listCharacters with the guild id on authenticated load', async () => {
    setupModule(
      { status: 'authenticated', user: stubUser, session: {} as never },
      'raider',
      [],
      [],
    );
    await createComponent();

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(guildService.listCharacters).toHaveBeenCalledWith('guild-1');
  });

  it('template renders character rows with class, spec, name, rank when characters exist', async () => {
    const chars: Character[] = [makeCharacter('c1', 'Druid', 'Balance')];
    setupModule(
      { status: 'authenticated', user: stubUser, session: {} as never },
      'raider',
      [],
      chars,
    );
    await createComponent();

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('Druid');
    expect(text).toContain('Balance');
    expect(text).toContain('Char-c1');
    expect(text).toContain('main');
    const link: HTMLAnchorElement | null = fixture.nativeElement.querySelector(
      'a[href="/characters/c1"]',
    );
    expect(link).not.toBeNull();
  });

  it('template renders "No characters found." when characters is empty', async () => {
    setupModule(
      { status: 'authenticated', user: stubUser, session: {} as never },
      'raider',
      [],
      [],
    );
    await createComponent();

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('No characters found.');
  });
});

describe('GuildDetailComponent roster view', () => {
  it('opens the game with characters, searches, and toggles one inline edit form', async () => {
    const forever: Character = {
      ...makeCharacter('frv', 'mage', 'Fire'),
      game_version: 'forever',
      can_manage: true,
      player_name: 'Lazykit',
      user_id: null,
    };
    const other: Character = { ...forever, id: 'other', name: 'Other', player_name: null };
    const state = signal<AuthState>({
      status: 'authenticated',
      user: stubUser,
      session: {} as never,
    });
    await TestBed.configureTestingModule({
      imports: [GuildDetailComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { state: state.asReadonly(), currentUser: computed(() => stubUser) },
        },
        {
          provide: GuildService,
          useValue: {
            getGuild: () => of({ ...makeGuild('admin'), game_versions: ['forever'] }),
            listMembers: () => of([stubMember, { ...stubMember, user_id: 'm', role: 'raider' }]),
            listCharacters: () => of([forever, other]),
          },
        },
        {
          provide: BattleNetService,
          useValue: { guildStatus: () => of({ imports: [] }) },
        },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => 'guild-1' } } },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(GuildDetailComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const component = fixture.componentInstance;

    expect(component.nameParts({ ...forever, name: 'Krava Druid' })).toEqual(['Krava', 'Druid']);
    expect(component.nameParts({ ...forever, name: 'Kravá' })).toEqual(['Kravá', '']);
    expect(component.gameVersion()).toBe('forever');
    expect(el.querySelector('[role=tab]')).toBeNull();
    expect(el.textContent).toContain('WoW Forever');
    expect(el.querySelectorAll('.tile')).toHaveLength(2);
    expect(component.applicants()).toHaveLength(1);
    expect(component.listedMembers().map((m) => m.user_id)).toEqual(['m']);

    component.roleFilter.set('tank');
    fixture.detectChanges();
    expect(el.querySelectorAll('.tile')).toHaveLength(0);
    component.roleFilter.set('melee');
    fixture.detectChanges();
    expect(el.querySelectorAll('.tile')).toHaveLength(2);
    component.roleFilter.set(null);
    component.search.set('lazy');
    fixture.detectChanges();
    expect(el.querySelectorAll('.tile')).toHaveLength(1);
    component.search.set('nobody');
    fixture.detectChanges();
    expect(el.textContent).toContain('No characters match your search.');
    component.search.set('');
    fixture.detectChanges();

    component.onEditCharacter(forever);
    fixture.detectChanges();
    expect(el.querySelectorAll('rc-character-form')).toHaveLength(1);
    component.onEditCharacter(forever);
    fixture.detectChanges();
    expect(el.querySelectorAll('rc-character-form')).toHaveLength(0);
  });
});
