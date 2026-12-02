import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { GuildService } from '../guild.service';
import { DiscordInstallCallbackComponent } from './discord-install-callback.component';

describe('DiscordInstallCallbackComponent', () => {
  let completeDiscordInstall: ReturnType<typeof vi.fn>;
  let navigate: ReturnType<typeof vi.spyOn>;
  let history: ReturnType<typeof vi.spyOn>;

  async function open(params: Record<string, string>, failure?: unknown) {
    completeDiscordInstall = vi
      .fn()
      .mockReturnValue(
        failure
          ? throwError(() => failure)
          : of({ guild_id: 'g', guild_code: 'phdc3w', server: {} }),
      );
    await TestBed.configureTestingModule({
      imports: [DiscordInstallCallbackComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(params) } },
        },
        { provide: GuildService, useValue: { completeDiscordInstall } },
      ],
    }).compileComponents();
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    history = vi.spyOn(window.history, 'replaceState');
    const fixture = TestBed.createComponent(DiscordInstallCallbackComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => vi.restoreAllMocks());

  it('links the server, then opens that guild settings', async () => {
    await open({ code: 'code', state: 'state', guild_id: '1' });
    expect(completeDiscordInstall).toHaveBeenCalledExactlyOnceWith({
      code: 'code',
      state: 'state',
    });
    expect(navigate).toHaveBeenCalledWith(['/guilds', 'phdc3w', 'settings'], { replaceUrl: true });
    expect(history.mock.calls[0].slice(1)).toEqual(['', '/discord/install/callback']);
  });

  it('reports a cancelled install through the backend', async () => {
    const fixture = await open(
      { error: 'access_denied', state: 'state' },
      new HttpErrorResponse({
        status: 400,
        error: { error: { code: 'discord.install_cancelled' } },
      }),
    );
    expect(completeDiscordInstall).toHaveBeenCalledWith({ error: 'access_denied', state: 'state' });
    expect(fixture.nativeElement.textContent).toContain('cancelled');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('explains an expired or foreign state', async () => {
    const fixture = await open(
      { code: 'code', state: 'old' },
      new HttpErrorResponse({
        status: 400,
        error: { error: { code: 'discord.invalid_install_state' } },
      }),
    );
    expect(fixture.nativeElement.textContent).toContain('expired');
  });

  it('rejects a link without state and never posts it', async () => {
    const fixture = await open({ code: 'code' });
    expect(completeDiscordInstall).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('invalid');
    expect(history).toHaveBeenCalled();
  });
});
