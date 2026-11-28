import { Component, inject, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { TitleStrategy, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { AppTitleStrategy, PageTitle } from './page-title';

const composition = signal<string | null>(null);

@Component({ template: '' })
class EditorPage {
  constructor() {
    inject(PageTitle).showDetail(composition);
  }
}

@Component({ template: '' })
class Empty {}

describe('PageTitle', () => {
  it('names the page, then what it shows and its guild, most specific first', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'list', title: 'Compositions', component: Empty },
          { path: 'editor', title: 'Composition', component: EditorPage },
        ]),
        { provide: TitleStrategy, useClass: AppTitleStrategy },
      ],
    });
    const title = TestBed.inject(Title);
    const pageTitle = TestBed.inject(PageTitle);
    pageTitle.guild.set('The Mighty');
    const harness = await RouterTestingHarness.create('/list');
    TestBed.tick();
    expect(title.getTitle()).toBe('Compositions · The Mighty · RaidComp');

    await harness.navigateByUrl('/editor');
    composition.set('Karazhan Thursday');
    TestBed.tick();
    expect(title.getTitle()).toBe('Karazhan Thursday · Composition · The Mighty · RaidComp');

    await harness.navigateByUrl('/list');
    TestBed.tick();
    expect(title.getTitle()).toBe('Compositions · The Mighty · RaidComp');

    pageTitle.guild.set(null);
    pageTitle.page.set(null);
    TestBed.tick();
    expect(title.getTitle()).toBe('RaidComp');
  });
});
