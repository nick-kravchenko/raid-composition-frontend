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
  examples: ['Ann', 'Bob'],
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

  it('saves only the shown game, leaves unset ranks out and reports the change', async () => {
    service.saveRanks.mockReturnValue(of([rank(0, 'main'), rank(1, 'alt')]));
    await setup();
    const changed = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);
    expect(fixture.nativeElement.querySelectorAll('select')).toHaveLength(2);
    expect(fixture.componentInstance.dirty()).toBe(false);
    await fixture.componentInstance.save();
    expect(service.saveRanks).not.toHaveBeenCalled();

    const [first, second] = fixture.componentInstance.rows();
    fixture.componentInstance.choose(second, 'alt');
    await fixture.componentInstance.save();
    expect(service.saveRanks).toHaveBeenLastCalledWith('guild', 'forever', [
      { guild_rank: 0, character_rank: 'main' },
      { guild_rank: 1, character_rank: 'alt' },
    ]);
    expect(changed).toHaveBeenCalledOnce();
    expect(fixture.componentInstance.dirty()).toBe(false);

    fixture.componentInstance.choose(first, '');
    await fixture.componentInstance.save();
    expect(service.saveRanks).toHaveBeenLastCalledWith('guild', 'forever', [
      { guild_rank: 1, character_rank: 'alt' },
    ]);
  });

  it('keeps unsaved choices when saving fails', async () => {
    service.saveRanks.mockReturnValue(throwError(() => new Error('failed')));
    await setup();
    const [, second] = fixture.componentInstance.rows();
    fixture.componentInstance.choose(second, 'main');
    await fixture.componentInstance.save();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Failed to save the mapping');
    expect(fixture.componentInstance.choice(second)).toBe('main');
    expect(fixture.componentInstance.saving()).toBe(false);
  });
});
