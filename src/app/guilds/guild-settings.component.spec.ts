import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { BattleNetService } from '../battlenet.service';
import { Guild, GuildMember } from '../guild.models';
import { GuildService } from '../guild.service';
import { GuildContext } from './guild-context';
import { GuildSettingsComponent } from './guild-settings.component';

const guild = (role: Guild['membership_role']): Guild =>
  ({
    id: 'guild-1',
    code: 'g1',
    name: 'The Mighty',
    realm: 'Silvermoon',
    region: 'eu',
    faction: 'horde',
    membership_role: role,
    game_versions: ['classicann', 'forever'],
  }) as Guild;

const member = (user_id: string, role: GuildMember['role']): GuildMember => ({
  user_id,
  role,
  discord: { id: user_id, username: user_id, global_name: null, avatar_url: '' },
  created_at: '',
  updated_at: '',
});

describe('GuildSettingsComponent', () => {
  const guildService = {
    listMembers: vi.fn(),
    promoteMember: vi.fn(),
    rejectApplicant: vi.fn(),
    getGuild: vi.fn(),
  };
  const battleNet = { guildStatus: vi.fn(), syncGuild: vi.fn() };

  async function open(role: Guild['membership_role']) {
    guildService.listMembers.mockReturnValue(
      of([member('lead', 'admin'), member('new', 'applicant')]),
    );
    guildService.promoteMember.mockReturnValue(of(member('new', 'raider')));
    battleNet.guildStatus.mockReturnValue(of({ imports: [] }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        GuildContext,
        { provide: GuildService, useValue: guildService },
        { provide: BattleNetService, useValue: battleNet },
      ],
    });
    TestBed.inject(GuildContext).set(guild(role));
    const fixture = TestBed.createComponent(GuildSettingsComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  const buttons = (el: HTMLElement) =>
    [...el.querySelectorAll('button')].map((b) => b.textContent?.trim());

  afterEach(() => vi.clearAllMocks());

  it('shows the guild and lets admins promote applicants', async () => {
    const fixture = await open('admin');
    const el: HTMLElement = fixture.nativeElement;

    expect(el.querySelector('h1')?.textContent).toBe('The Mighty');
    expect(el.querySelector('rc-faction-icon')?.getAttribute('aria-label')).toBe('Horde');
    expect(buttons(el)).toContain('Promote to Raider');
    expect(buttons(el)).toContain('Refresh roster');

    await fixture.componentInstance.onPromoteMember('new', 'raider');
    expect(guildService.promoteMember).toHaveBeenCalledWith('guild-1', 'new', 'raider');
    expect(fixture.componentInstance.applicants()).toEqual([]);
  });

  it('gives raiders the members and sync status only', async () => {
    const fixture = await open('raider');
    const el: HTMLElement = fixture.nativeElement;

    expect(buttons(el)).not.toContain('Promote to Raider');
    expect(buttons(el)).not.toContain('Refresh roster');
    expect(fixture.componentInstance.listedMembers()).toHaveLength(2);
  });

  it('maps ranks for the first game the guild plays', async () => {
    const fixture = await open('officer');
    expect(fixture.componentInstance.rankGame()).toBe('classicann');
  });

  it('closes the guild when a sync shows access was lost', async () => {
    const fixture = await open('admin');
    battleNet.syncGuild.mockReturnValue(of({ imports: [] }));
    battleNet.guildStatus.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 403 })));

    await fixture.componentInstance.refreshRoster();

    const context = TestBed.inject(GuildContext);
    expect(context.guild()).toBeNull();
    expect(context.error()).toContain('access changed');
  });
});
