import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { Character } from '../guild.models';
import { GuildService } from '../guild.service';
import { CharacterFormComponent } from './character-form.component';
describe('Character preference form', () => {
  it('allows unset imported metadata preferences while keeping provider identity read-only', async () => {
    const character: Character = {
      id: 'character',
      guild_id: 'guild',
      game_version: 'forever',
      user_id: null,
      player_name: null,
      owner: null,
      can_manage: true,
      provider_managed: true,
      name: 'First Last',
      region: 'eu',
      server: null,
      class: 'unknown',
      race: 'unknown',
      spec: '',
      role: 'unknown',
      rank: 'alt',
      rank_override: null,
      automatic_rank: 'main',
      created_at: '',
      updated_at: '',
      deleted_at: null,
    };
    const update = vi.fn().mockReturnValue(of({ ...character, rank: 'main' }));
    await TestBed.configureTestingModule({
      imports: [CharacterFormComponent],
      providers: [{ provide: GuildService, useValue: { updateCharacter: update } }],
    }).compileComponents();
    const fixture = TestBed.createComponent(CharacterFormComponent);
    fixture.componentRef.setInput('character', character);
    fixture.detectChanges();
    const labels = Array.from(
      fixture.nativeElement.querySelectorAll('label') as NodeListOf<HTMLLabelElement>,
    ).map((label) => label.firstChild?.textContent?.trim());
    expect(labels).toEqual(['Spec', 'Role', 'Main / alt', 'Player name (until bound)']);
    expect(fixture.nativeElement.textContent).toContain('First Last');
    expect(fixture.nativeElement.textContent).toContain('Unknown');
    expect(fixture.componentInstance.rank()).toBe('auto');
    expect(fixture.nativeElement.textContent).toContain('Automatic (Main)');
    fixture.componentInstance.rank.set('main');
    await fixture.componentInstance.onSubmit();
    expect(update).toHaveBeenCalledExactlyOnceWith('character', {
      spec: '',
      role: 'unknown',
      rank: 'main',
      player_name: null,
    });
  });
});
