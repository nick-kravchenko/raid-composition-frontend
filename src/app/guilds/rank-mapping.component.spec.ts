import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { GuildRank } from '../guild.models';
import { GuildService } from '../guild.service';
import { RankMappingComponent } from './rank-mapping.component';

const rank = (guild_rank: number, character_rank: GuildRank['character_rank']): GuildRank => ({
  game_version: 'forever',
  guild_rank,
  guild_rank_name: null,
  character_rank,
  character_count: 2,
});

describe('RankMappingComponent', () => {
  let fixture: ComponentFixture<RankMappingComponent>;
  let service: { listRanks: ReturnType<typeof vi.fn>; saveRanks: ReturnType<typeof vi.fn> };
  const ranks = [rank(0, 'main'), rank(1, null), { ...rank(5, null), game_version: 'classicann' }];

  async function setup(): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [RankMappingComponent],
      providers: [{ provide: GuildService, useValue: service }],
    }).compileComponents();
    fixture = TestBed.createComponent(RankMappingComponent);
    fixture.componentRef.setInput('guildId', 'guild');
    fixture.componentRef.setInput('gameVersion', 'forever');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(() => {
    service = { listRanks: vi.fn().mockReturnValue(of(ranks)), saveRanks: vi.fn() };
  });

  it('saves names and ranks of the shown game only and reports the change', async () => {
    service.saveRanks.mockReturnValue(
      of([rank(0, 'main'), { ...rank(1, 'alt'), guild_rank_name: 'Officer' }]),
    );
    await setup();
    const changed = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelectorAll('select')).toHaveLength(2);
    expect(el.querySelector('input')?.placeholder).toBe('Rank 1');
    await fixture.componentInstance.save();
    expect(service.saveRanks).not.toHaveBeenCalled();

    const [, second] = fixture.componentInstance.rows();
    fixture.componentInstance.edit(second, { name: ' Officer ' });
    fixture.componentInstance.edit(second, { rank: 'alt' });
    await fixture.componentInstance.save();
    expect(service.saveRanks).toHaveBeenCalledExactlyOnceWith('guild', 'forever', [
      { guild_rank: 0, character_rank: 'main', name: null },
      { guild_rank: 1, character_rank: 'alt', name: 'Officer' },
    ]);
    expect(changed).toHaveBeenCalledOnce();
    expect(fixture.componentInstance.dirty()).toBe(false);
  });

  it('keeps unsaved choices when saving fails', async () => {
    service.saveRanks.mockReturnValue(throwError(() => new Error('failed')));
    await setup();
    const [, second] = fixture.componentInstance.rows();
    fixture.componentInstance.edit(second, { name: 'Officer' });
    await fixture.componentInstance.save();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Failed to save the ranks');
    expect(fixture.componentInstance.value(second).name).toBe('Officer');
    expect(fixture.componentInstance.saving()).toBe(false);
  });
});
