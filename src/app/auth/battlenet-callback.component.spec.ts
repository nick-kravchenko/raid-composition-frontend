import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { BattleNetService } from '../battlenet.service';
import { BattleNetCallbackComponent } from './battlenet-callback.component';
describe('BattleNetCallbackComponent', () => {
  let callback: ReturnType<typeof vi.fn>;
  let navigate: ReturnType<typeof vi.spyOn>;
  let history: ReturnType<typeof vi.spyOn>;
  async function setup(params: Record<string, string>) {
    callback = vi.fn().mockReturnValue(of({ connected: true, imports: [] }));
    await TestBed.configureTestingModule({
      imports: [BattleNetCallbackComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(params) } },
        },
        { provide: BattleNetService, useValue: { callback } },
      ],
    }).compileComponents();
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    history = vi.spyOn(window.history, 'replaceState');
    return () => {
      const fixture = TestBed.createComponent(BattleNetCallbackComponent);
      fixture.detectChanges();
      return fixture;
    };
  }
  afterEach(() => vi.restoreAllMocks());
  it('exchanges a valid callback then replaces navigation to the profile', async () => {
    const create = await setup({ code: 'code', state: 'state' });
    const fixture = create();
    await fixture.whenStable();
    expect(callback).toHaveBeenCalledExactlyOnceWith({ code: 'code', state: 'state' });
    expect(navigate).toHaveBeenCalledWith(['/profile'], { replaceUrl: true });
    expect(history.mock.calls[0].slice(1)).toEqual(['', '/auth/battlenet/callback']);
  });
  it('consumes cancellation through the backend and offers a profile retry', async () => {
    const create = await setup({ error: 'access_denied', state: 'state' });
    callback.mockReturnValue(throwError(() => new Error('cancelled')));
    const fixture = create();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(callback).toHaveBeenCalledExactlyOnceWith({ error: 'access_denied', state: 'state' });
    expect(fixture.nativeElement.textContent).toContain('cancelled');
    expect(navigate).not.toHaveBeenCalled();
  });
  it('rejects missing state and removes authorization material without exchanging', async () => {
    const create = await setup({ code: 'code' });
    const fixture = create();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(callback).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('invalid');
    expect(history).toHaveBeenCalled();
  });
  it('reports a failed exchange without retrying a single-use code', async () => {
    const create = await setup({ code: 'code', state: 'state' });
    callback.mockReturnValue(throwError(() => new Error('offline')));
    const fixture = create();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(callback).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.textContent).toContain('could not be imported');
    expect(navigate).not.toHaveBeenCalled();
  });
});
