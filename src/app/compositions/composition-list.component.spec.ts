import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { Composition, GameVersion, Guild } from '../guild.models';
import { GuildContext } from '../guilds/guild-context';
import { CompositionListComponent } from './composition-list.component';
import { CompositionService } from './composition.service';

describe('CompositionListComponent', () => {
  const create = vi.fn();
  const remove = vi.fn().mockReturnValue(of(undefined));

  async function setup(games: GameVersion[], compositions: Partial<Composition>[] = []) {
    create.mockReset().mockReturnValue(of({ id: 'new' }));
    await TestBed.configureTestingModule({
      imports: [CompositionListComponent],
      providers: [
        provideRouter([]),
        GuildContext,
        {
          provide: CompositionService,
          useValue: { list: () => of(compositions), create, delete: remove },
        },
      ],
    }).compileComponents();
    TestBed.inject(GuildContext).set({
      id: 'g',
      name: 'G',
      membership_role: 'admin',
      game_versions: games,
    } as Guild);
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

  it('asks in the overlay before deleting a composition', async () => {
    remove.mockClear();
    const fixture = await setup(
      ['forever'],
      [{ id: 'c', number: 1, name: 'Tuesday', game_version: 'forever', raid_size: 25, raids: [] }],
    );
    const el: HTMLElement = fixture.nativeElement;
    const overlay = () => el.querySelector('rc-confirm-overlay')!;
    const click = (text: string) =>
      [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!.click();

    expect(overlay().classList).not.toContain('visible');
    click('Delete');
    fixture.detectChanges();
    expect(overlay().classList).toContain('visible');
    expect(overlay().textContent).toContain('Are you sure you want to delete Tuesday?');

    click('No, I changed my mind');
    fixture.detectChanges();
    expect(overlay().classList).not.toContain('visible');
    expect(remove).not.toHaveBeenCalled();

    click('Delete');
    fixture.detectChanges();
    click('Yes, delete it');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(remove).toHaveBeenCalledExactlyOnceWith('g', 'c');
    expect(el.textContent).toContain('No compositions yet.');
  });
});
