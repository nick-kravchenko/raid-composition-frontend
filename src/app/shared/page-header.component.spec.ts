import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { PageHeaderComponent } from './page-header.component';

describe('PageHeaderComponent', () => {
  it('links every parent page and shows none when there are no parents', async () => {
    await TestBed.configureTestingModule({
      imports: [PageHeaderComponent],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(PageHeaderComponent);
    fixture.componentRef.setInput('heading', 'Compositions');
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('nav')).toBeNull();

    fixture.componentRef.setInput('crumbs', [
      { label: 'Guilds', link: ['/guilds'] },
      { label: 'Nightwatch', link: ['/guilds', 'g1'] },
    ]);
    fixture.detectChanges();
    expect(
      [...el.querySelectorAll('nav a')].map((a) => [a.textContent, a.getAttribute('href')]),
    ).toEqual([
      ['Guilds', '/guilds'],
      ['Nightwatch', '/guilds/g1'],
    ]);
    expect(el.querySelector('h1')?.textContent).toBe('Compositions');
  });
});
