import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';

import { GameVersion, Guild } from '../guild.models';
import { GuildSelectionService } from '../guilds/guild-selection.service';
import { BisComponent } from './bis.component';
import { BisService } from './bis-data';

describe('BisComponent', () => {
  async function open(url: string, played: GameVersion[] | null) {
    const guild = signal(played ? ({ code: 'g', game_versions: played } as Guild) : null);
    const list = vi.fn().mockReturnValue(of([]));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'bis', component: BisComponent },
          { path: 'bis/:spec', component: BisComponent },
        ]),
        { provide: GuildSelectionService, useValue: { current: computed(() => guild()) } },
        { provide: BisService, useValue: { list } },
      ],
    });
    const harness = await RouterTestingHarness.create(url);
    harness.detectChanges();
    return { el: harness.routeNativeElement!, list, harness };
  }

  it("shows the picked guild's game without a switcher", async () => {
    const { el, list } = await open('/bis/warrior-fury', ['forever']);

    expect(el.querySelector('nav[aria-label="Game"]')).toBeNull();
    expect(el.textContent).toContain('WoW Forever');
    expect(list).toHaveBeenLastCalledWith('forever', 'warrior-fury');
    expect(el.querySelector('a[href="/bis/priest-discipline"]')).not.toBeNull();
  });

  it('offers both games only to a guild that plays both', async () => {
    const { el, list, harness } = await open('/bis', ['classicann', 'forever']);

    const tabs = [...el.querySelectorAll('nav[aria-label="Game"] a')].map((a) =>
      a.textContent!.trim(),
    );
    expect(tabs).toEqual(['TBC Anniversary', 'WoW Forever']);
    expect(list).toHaveBeenLastCalledWith('classicann', 'druid-balance');

    await harness.navigateByUrl('/bis/rogue-combat?game=forever');
    harness.detectChanges();
    expect(list).toHaveBeenLastCalledWith('forever', 'rogue-combat');
  });
});
