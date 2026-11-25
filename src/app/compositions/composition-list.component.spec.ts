import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { Composition, GameVersion, Guild } from '../guild.models';
import { GuildService } from '../guild.service';
import { CompositionListComponent } from './composition-list.component';
import { CompositionService } from './composition.service';

describe('CompositionListComponent', () => {
  const create = vi.fn();

  async function setup(games: GameVersion[], compositions: Partial<Composition>[] = []) {
    create.mockReset().mockReturnValue(of({ id: 'new' }));
    await TestBed.configureTestingModule({
      imports: [CompositionListComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: () => ({ id: 'u' }) } },
        {
          provide: GuildService,
          useValue: {
            getGuild: () =>
              of({ id: 'g', name: 'G', membership_role: 'admin', game_versions: games } as Guild),
          },
        },
        { provide: CompositionService, useValue: { list: () => of(compositions), create } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => 'g' } } },
        },
      ],
    }).compileComponents();
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(CompositionListComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it("creates in the guild's only game without a switcher", async () => {
    const fixture = await setup(['forever']);
    expect(fixture.nativeElement.querySelector('[role=tab]')).toBeNull();
    fixture.componentInstance.name.set('Tuesday');
    await fixture.componentInstance.onCreate();
    expect(create).toHaveBeenCalledExactlyOnceWith('g', {
      game_version: 'forever',
      name: 'Tuesday',
      raid_size: 25,
    });
  });

  it('keeps the switcher for a guild with both games', async () => {
    const fixture = await setup(
      ['classicann', 'forever'],
      [{ id: 'c', name: 'C', game_version: 'forever', raid_size: 10, raids: [] }],
    );
    expect(fixture.nativeElement.querySelectorAll('[role=tab]')).toHaveLength(2);
    expect(fixture.componentInstance.gameVersion()).toBe('forever');
  });
});
