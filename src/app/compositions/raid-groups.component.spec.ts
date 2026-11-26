import { TestBed } from '@angular/core/testing';

import { Character } from '../guild.models';
import { RaidGroupsComponent } from './raid-groups.component';

const character = (id: string) =>
  ({ id, name: id, class: 'mage', spec: 'Fire', role: 'ranged', rank: 'main' }) as Character;

describe('RaidGroupsComponent', () => {
  function render(slots: (Character | undefined)[], bench: Character[] | null, editable = false) {
    const fixture = TestBed.createComponent(RaidGroupsComponent);
    fixture.componentRef.setInput('slots', slots);
    fixture.componentRef.setInput('bench', bench);
    fixture.componentRef.setInput('editable', editable);
    fixture.detectChanges();
    return fixture;
  }

  it('draws one labelled row of five per group and hides a missing bench', () => {
    const fixture = render([character('a'), undefined, ...Array(8).fill(undefined)], null);
    const el: HTMLElement = fixture.nativeElement;

    expect([...el.querySelectorAll('.groups .label')].map((l) => l.textContent)).toEqual([
      'G1',
      'G2',
    ]);
    expect(el.querySelectorAll('.groups rc-character-tile')).toHaveLength(10);
    expect(el.querySelector('.bench')).toBeNull();
  });

  it('reports slot and bench clicks by position when editable', () => {
    const fixture = render(Array(5).fill(undefined), [character('b'), character('c')], true);
    const slotClick = vi.fn();
    const benchClick = vi.fn();
    fixture.componentInstance.slotClick.subscribe(slotClick);
    fixture.componentInstance.benchClick.subscribe(benchClick);
    const el: HTMLElement = fixture.nativeElement;

    (el.querySelectorAll('.groups rc-character-tile')[3] as HTMLElement).click();
    (el.querySelectorAll('.bench-slots .slot')[1] as HTMLElement).click();

    expect(slotClick).toHaveBeenCalledExactlyOnceWith(3);
    expect(benchClick).toHaveBeenCalledExactlyOnceWith(1);
    expect(el.querySelector('.bench-drop')).not.toBeNull();
  });
});
