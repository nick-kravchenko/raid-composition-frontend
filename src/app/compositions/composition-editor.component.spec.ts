import { computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { Character, Composition, Guild, GuildRole } from '../guild.models';
import { GuildService } from '../guild.service';
import { GuildContext } from '../guilds/guild-context';
import { CompositionEditorComponent } from './composition-editor.component';
import { CompositionService } from './composition.service';

function makeCharacter(id: string, overrides: Partial<Character> = {}): Character {
  return {
    id,
    guild_id: 'g1',
    game_version: 'classicann',
    user_id: null,
    player_name: null,
    owner: null,
    can_manage: false,
    name: `Name-${id}`,
    region: 'eu',
    server: 's',
    class: 'warrior',
    race: 'Orc',
    spec: 'Fury',
    role: 'melee',
    rank: 'main',
    created_at: '',
    updated_at: '',
    deleted_at: null,
    ...overrides,
  };
}

describe('CompositionEditorComponent', () => {
  let fixture: ComponentFixture<CompositionEditorComponent>;
  let component: CompositionEditorComponent;
  let compositionService: { resolve: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> };

  const composition: Composition = {
    id: 'c1',
    number: 1,
    guild_id: 'g1',
    game_version: 'classicann',
    name: 'Kara',
    raid_size: 10,
    raids: [{ title: 'Team A', slots: ['a', ...new Array(9).fill(null)], bench: [] }],
    revision: 4,
    created_at: '',
    updated_at: '',
  };

  async function setup(role: GuildRole): Promise<void> {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const guild = { id: 'g1', code: 'g1', name: 'G', membership_role: role } as Guild;
    compositionService = {
      resolve: vi.fn().mockReturnValue(of(composition)),
      update: vi.fn().mockReturnValue(of({ ...composition, revision: 5 })),
    };
    const state = signal({ status: 'authenticated', user: { id: 'u1' } });
    TestBed.configureTestingModule({
      imports: [CompositionEditorComponent],
      providers: [
        GuildContext,
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { currentUser: computed(() => state().user) },
        },
        {
          provide: GuildService,
          useValue: {
            resolveGuild: () => of(guild),
            listCharacters: () =>
              of([
                makeCharacter('a'),
                makeCharacter('b'),
                makeCharacter('frv', { game_version: 'forever' }),
              ]),
          },
        },
        { provide: CompositionService, useValue: compositionService },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: { get: (key: string) => (key === 'id' ? 'g1' : 'c1') },
            },
          },
        },
      ],
    });
    // The guild page loads the guild before opening this page.
    TestBed.inject(GuildContext).set(guild);
    fixture = TestBed.createComponent(CompositionEditorComponent);
    component = fixture.componentInstance;
    await component.ngOnInit();
    fixture.detectChanges();
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it('offers only unplaced characters of the composition game version', async () => {
    await setup('admin');
    const ids = component.availableCharacters().map((c) => c.id);
    expect(ids).toEqual(['b']);
  });

  it('clears a raid only after the overlay confirms it', async () => {
    await setup('admin');
    const el: HTMLElement = fixture.nativeElement;
    const overlays = () => [...el.querySelectorAll('rc-confirm-overlay')];
    expect(overlays().some((o) => o.classList.contains('visible'))).toBe(false);

    (el.querySelector('button[aria-label="Clear raid"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    const open = overlays().find((o) => o.classList.contains('visible'))!;
    expect(open.textContent).toContain('Are you sure you want to clear this raid?');
    expect(component.raids()[0].slots.some((id) => id)).toBe(true);

    (open.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.raids()[0].slots.some((id) => id)).toBe(false);
    expect(overlays().some((o) => o.classList.contains('visible'))).toBe(false);
  });

  it('hides characters below the level cap until the filter is unticked', async () => {
    await setup('admin');
    const base = component.characters()[0];
    component.characters.set([
      { ...base, id: 'capped', level: 70 },
      { ...base, id: 'levelling', level: 69 },
      { ...base, id: 'unknown', level: null },
    ]);
    expect(component.capFilter()).toBe(true);
    expect(component.availableCharacters().map((c) => c.id)).toEqual(['capped', 'unknown']);

    const box = fixture.nativeElement.querySelector('.editor-check input') as HTMLInputElement;
    box.click();
    expect(component.availableCharacters().map((c) => c.id)).toEqual([
      'capped',
      'levelling',
      'unknown',
    ]);
  });

  it('keeps characters without a role visible under filters of their class', async () => {
    await setup('admin');
    const base = component.characters()[0];
    component.characters.set([
      { ...base, id: 'unset', class: 'mage', role: 'unknown' },
      { ...base, id: 'healer', class: 'priest', role: 'heal' },
      { ...base, id: 'shadow', class: 'priest', role: 'ranged' },
    ]);
    const shown = () => component.availableCharacters().map((c) => c.id);
    component.toggleRoleFilter(component.roleFilters.find((f) => f.key === 'mage_ranged')!);
    expect(shown()).toEqual(['unset']);
    component.toggleRoleFilter(component.roleFilters.find((f) => f.key === 'priest_heal')!);
    expect(shown().sort()).toEqual(['healer', 'unset']);
    component.toggleRoleFilter(component.roleFilters.find((f) => f.key === 'mage_ranged')!);
    expect(shown()).toEqual(['healer']);
    component.rankFilter.set(base.rank === 'main' ? 'alt' : 'main');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No characters match these filters.');
    component.clearFilters();
    expect(shown()).toHaveLength(3);
  });

  it('autosaves edits with the current revision, debounced', async () => {
    await setup('officer');

    component.onRosterClick('b');
    component.onTitleChange(0, 'Team B');
    expect(component.saveStatus()).toBe('unsaved');
    expect(compositionService.update).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(600);

    expect(compositionService.update).toHaveBeenCalledTimes(1);
    const [, , payload] = compositionService.update.mock.calls[0];
    expect(payload.revision).toBe(4);
    expect(payload.raids[0].title).toBe('Team B');
    expect(payload.raids[0].slots.slice(0, 2)).toEqual(['a', 'b']);
    expect(component.saveStatus()).toBe('saved');

    component.onSlotClick('b');
    await vi.advanceTimersByTimeAsync(600);
    expect(compositionService.update.mock.calls[1][2].revision).toBe(5);
  });

  it('stores the last change before the page is left', async () => {
    await setup('officer');
    const responses = [new Subject<Composition>(), new Subject<Composition>()];
    compositionService.update.mockReturnValueOnce(responses[0]).mockReturnValueOnce(responses[1]);

    component.onRosterClick('b');
    await vi.advanceTimersByTimeAsync(600);
    component.onTitleChange(0, 'Team B');
    let left = false;
    void component.flush().then(() => (left = true));
    await vi.advanceTimersByTimeAsync(0);
    expect(left).toBe(false);

    responses[0].next({ ...composition, revision: 5 });
    await vi.advanceTimersByTimeAsync(0);
    expect(left).toBe(false);
    expect(compositionService.update.mock.calls[1][2]).toMatchObject({
      revision: 5,
      raids: [{ title: 'Team B' }],
    });

    responses[1].next({ ...composition, revision: 6 });
    await vi.advanceTimersByTimeAsync(0);
    expect(left).toBe(true);
    await vi.advanceTimersByTimeAsync(600);
    expect(compositionService.update).toHaveBeenCalledTimes(2);
  });

  it('stops saving and offers a reload when someone else changed it', async () => {
    await setup('admin');
    compositionService.update.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 409 })),
    );

    component.onRosterClick('b');
    await vi.advanceTimersByTimeAsync(600);
    expect(component.saveStatus()).toBe('conflict');

    component.onSlotClick('a');
    await vi.advanceTimersByTimeAsync(600);
    expect(compositionService.update).toHaveBeenCalledTimes(1);

    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Reload');
  });

  it('gives raiders a read-only view that never saves', async () => {
    await setup('raider');

    expect(fixture.nativeElement.querySelector('.editor-sidebar')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Name-a');
    expect(fixture.nativeElement.querySelector('.editor-add')).toBeNull();

    component.onRosterClick('b');
    await vi.advanceTimersByTimeAsync(600);
    expect(compositionService.update).not.toHaveBeenCalled();
  });

  it.each([10, 20, 25, 40])('renders %i slots in groups of five', async (size) => {
    await setup('admin');
    component.onRaidSizeChange(size);
    fixture.detectChanges();

    const article = fixture.nativeElement.querySelector('.editor-raid');
    expect(article.querySelectorAll('rc-raid-groups .groups rc-character-tile')).toHaveLength(size);
    expect(article.querySelectorAll('rc-raid-groups .groups .label')).toHaveLength(size / 5);
  });

  describe('flex specs', () => {
    const specButton = (id: string) =>
      (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
        `button[aria-label="Flex spec of Name-${id}"]`,
      );

    it('flexes a placed character for this composition and saves it', async () => {
      await setup('admin');
      expect(component.roleCount(component.raids()[0], 'tank')).toBe(0);

      specButton('a')!.click();
      fixture.detectChanges();
      const options = [
        ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
          '.flex-menu button',
        ),
      ];
      const label = (o: HTMLElement) =>
        o.querySelector('span')?.textContent?.replace(/\s+/g, ' ').trim();
      expect(options.map(label)).toEqual(['Fury melee', 'Arms melee', 'Protection tank']);
      expect(options.map((o) => !!o.querySelector('.flex-main'))).toEqual([true, false, false]);
      options.find((o) => o.textContent?.includes('Protection'))!.click();
      fixture.detectChanges();

      expect(component.flexMenu()).toBeNull();
      expect(component.character('a')).toMatchObject({
        spec: 'Protection',
        role: 'tank',
        flexed: true,
      });
      expect(component.roleCount(component.raids()[0], 'tank')).toBe(1);
      expect(component.saveStatus()).toBe('unsaved');
      expect(compositionService.update).not.toHaveBeenCalled();

      vi.runAllTimers();
      expect(compositionService.update).toHaveBeenCalledWith(
        'g1',
        'c1',
        expect.objectContaining({ flex: { a: { spec: 'Protection', role: 'tank' } } }),
      );
    });

    it('drops the flex when the character leaves the composition', async () => {
      await setup('admin');
      component.flex.set({ a: { spec: 'Protection', role: 'tank' } });
      component.onSlotClick('a');
      expect(component.flex()).toEqual({});
    });

    it('loads a stored flex and shows it to viewers without the menu', async () => {
      composition.flex = { a: { spec: 'Arms', role: 'melee' } };
      try {
        await setup('raider');
        expect(component.character('a')).toMatchObject({ spec: 'Arms', flexed: true });
        expect(specButton('a')).toBeNull();
        expect((fixture.nativeElement as HTMLElement).querySelector('.icon--flex')).not.toBeNull();
      } finally {
        delete composition.flex;
      }
    });
  });
});
