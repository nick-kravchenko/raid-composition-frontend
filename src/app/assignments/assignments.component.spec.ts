import { computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { CompositionService } from '../compositions/composition.service';
import { Character, Composition, GameVersion, Guild } from '../guild.models';
import { GuildService } from '../guild.service';
import { GuildContext } from '../guilds/guild-context';
import { AssignmentsComponent } from './assignments.component';

const character = (id: string, name: string) =>
  ({
    id,
    name,
    game_version: 'classicann',
    class: 'shaman',
    spec: 'Restoration',
    role: 'heal',
    user_id: null,
  }) as Character;

describe('AssignmentsComponent', () => {
  let fixture: ComponentFixture<AssignmentsComponent>;
  let element: HTMLElement;

  async function setup(
    options: {
      game?: GameVersion;
      query?: Record<string, string>;
      signedIn?: boolean;
      response?: Observable<Composition>;
      flex?: Composition['flex'];
    } = {},
  ): Promise<void> {
    const composition = {
      id: 'c1',
      number: 1,
      name: 'Kara',
      game_version: options.game ?? 'classicann',
      raid_size: 10,
      raids: ['a', 'b'].map((id) => ({
        title: `Team ${id}`,
        slots: [id, ...new Array(9).fill(null)],
        bench: [],
      })),
      flex: options.flex,
    } as unknown as Composition;
    const user = signal(options.signedIn === false ? null : { id: 'me' });
    await TestBed.configureTestingModule({
      imports: [AssignmentsComponent],
      providers: [
        GuildContext,
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: computed(() => user()) } },
        {
          provide: GuildService,
          useValue: {
            resolveGuild: () => of({ id: 'g1', code: 'g1', name: 'G' } as Guild),
            listCharacters: () => of([character('a', 'Alpha'), character('b', 'Beta')]),
          },
        },
        {
          provide: CompositionService,
          useValue: { resolve: () => options.response ?? of(composition) },
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap({ id: 'g1', compositionId: 'c1' }) },
            // The pane is a path parameter; the raid stays in the query.
            paramMap: new BehaviorSubject(
              convertToParamMap({
                id: 'g1',
                compositionId: 'c1',
                tab: options.query?.['tab'] ?? '',
              }),
            ),
            queryParamMap: new BehaviorSubject(
              convertToParamMap({ raid: options.query?.['raid'] ?? '' }),
            ),
          },
        },
      ],
    }).compileComponents();
    // The guild page loads the guild before opening this page.
    TestBed.inject(GuildContext).set({
      id: 'g1',
      code: 'g1',
      name: 'G',
      membership_role: 'raider',
    } as Guild);
    fixture = TestBed.createComponent(AssignmentsComponent);
    element = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const paneLabels = () =>
    [...element.querySelectorAll('.panes button')].map((b) => b.textContent!.trim());

  it('shows raid-wide duties of the first raid', async () => {
    await setup();
    expect(element.textContent).toContain('Bloodlust');
    expect(element.textContent).toContain('Alpha');
    expect(element.textContent).not.toContain('Beta');
    expect(paneLabels()).toHaveLength(6);
  });

  it('follows the raid and tab in the address', async () => {
    await setup({ query: { raid: '2', tab: 'bt' } });
    expect(element.textContent).toContain('Beta');
    expect(element.textContent).toContain('Illidan Stormrage');
  });

  it('ignores an unknown raid or tab', async () => {
    await setup({ query: { raid: '9', tab: 'nope' } });
    expect(element.textContent).toContain('Alpha');
    expect(element.textContent).toContain('Bloodlust');
  });

  it('offers each game its own raids', async () => {
    await setup({ game: 'forever' });
    expect(element.textContent).toContain('This raid has no characters yet.');
    expect(fixture.componentInstance.panes().map((pane) => pane.key)).toEqual([
      'raid-wide',
      'barrow-deeps',
      'hyjal-summit',
      'bwl',
    ]);
  });

  it('copies notes and reports a refused clipboard', async () => {
    await setup({ query: { tab: 'tk' } });
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const item = { label: 'Note', text: 'text' };
    await fixture.componentInstance.copy('note', item);
    expect(writeText).toHaveBeenCalledWith('text');
    expect(fixture.componentInstance.copied()).toBe('note');
    await fixture.componentInstance.copy('note', item);
    expect(fixture.componentInstance.copyError()).toBe(true);
    vi.unstubAllGlobals();
  });

  it('plays the specs flexed in the composition', async () => {
    await setup({ flex: { a: { spec: 'Enhancement', role: 'melee' } } });
    const roster = (
      fixture.componentInstance as unknown as { roster: () => ReadonlyMap<string, Character> }
    ).roster();
    expect(roster.get('a')).toMatchObject({ spec: 'Enhancement', role: 'melee', flexed: true });
    expect(roster.get('b')).toMatchObject({ spec: 'Restoration', role: 'heal' });
    expect(element.querySelector('.icon--flex')).not.toBeNull();
  });

  it('explains a missing approval', async () => {
    await setup({ response: throwError(() => new HttpErrorResponse({ status: 403 })) });
    expect(element.textContent).toContain('once a guild admin approves you');
  });

  it('asks guests to sign in', async () => {
    await setup({ signedIn: false });
    expect(element.textContent).toContain('Please sign in');
  });
});
