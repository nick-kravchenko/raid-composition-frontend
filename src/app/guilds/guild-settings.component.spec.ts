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
    discordLink: vi.fn(),
    discordInstallUrl: vi.fn(),
    resyncDiscord: vi.fn(),
    unlinkDiscord: vi.fn(),
  };
  const server = {
    id: '123456789012345678',
    name: 'Mighty Discord',
    icon_url: null,
    bot_present: true,
    member_count: 42,
    last_full_sync_at: '2026-12-02T12:00:00Z',
  };
  const battleNet = { guildStatus: vi.fn(), syncGuild: vi.fn() };

  let discordLink: { linked: boolean; server: typeof server | null } = {
    linked: false,
    server: null,
  };

  async function open(role: Guild['membership_role']) {
    guildService.listMembers.mockReturnValue(
      of([member('lead', 'admin'), member('new', 'applicant')]),
    );
    guildService.promoteMember.mockReturnValue(of(member('new', 'raider')));
    battleNet.guildStatus.mockReturnValue(of({ imports: [] }));
    guildService.discordLink.mockReturnValue(of(discordLink));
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

  describe('Discord server', () => {
    const settled = async (role: Guild['membership_role']) => {
      const fixture = await open(role);
      await fixture.whenStable();
      fixture.detectChanges();
      return fixture;
    };

    afterEach(() => {
      discordLink = { linked: false, server: null };
    });

    it('offers admins to connect an unlinked guild', async () => {
      const fixture = await settled('admin');
      expect(buttons(fixture.nativeElement)).toContain('Connect Discord');
      expect(guildService.discordLink).toHaveBeenCalledWith('guild-1');
    });

    it('is hidden from everyone but admins', async () => {
      const fixture = await settled('officer');
      expect(fixture.nativeElement.textContent).not.toContain('Discord server');
      expect(guildService.discordLink).not.toHaveBeenCalled();
    });

    it('shows a linked server with resync and unlink', async () => {
      discordLink = { linked: true, server };
      const fixture = await settled('admin');
      const el: HTMLElement = fixture.nativeElement;
      expect(el.textContent).toContain('Mighty Discord');
      expect(el.textContent).toContain('42 members');
      expect(el.textContent).toContain('Bot active');
      expect(buttons(el)).toEqual(
        expect.arrayContaining(['Resync now', 'Update bot permissions', 'Unlink']),
      );
    });

    it('offers to connect again once the bot was removed', async () => {
      discordLink = { linked: true, server: { ...server, bot_present: false } };
      const fixture = await settled('admin');
      expect(fixture.nativeElement.textContent).toContain('Bot removed');
      expect(buttons(fixture.nativeElement)).toContain('Connect again');
      expect(buttons(fixture.nativeElement)).not.toContain('Resync now');
    });

    it('explains a resync that came too soon', async () => {
      discordLink = { linked: true, server };
      const fixture = await settled('admin');
      guildService.resyncDiscord.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 429 })),
      );
      await fixture.componentInstance.resyncDiscord();
      expect(fixture.componentInstance.discordError()).toContain('few minutes');
      expect(fixture.componentInstance.discordBusy()).toBeNull();
    });

    it('unlinks after confirmation', async () => {
      discordLink = { linked: true, server };
      const fixture = await settled('admin');
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      guildService.unlinkDiscord.mockReturnValue(of(undefined));
      await fixture.componentInstance.unlinkDiscord();
      expect(guildService.unlinkDiscord).toHaveBeenCalledWith('guild-1');
      expect(fixture.componentInstance.discord()).toEqual({ linked: false, server: null });
    });

    it('prefers the server nickname for member names', async () => {
      const fixture = await settled('admin');
      const named = member('m', 'raider');
      named.discord = { ...named.discord, global_name: 'Cheezy', display_name: 'Roomba' };
      expect(fixture.componentInstance.memberName(named)).toBe('Roomba');
    });
  });
});
