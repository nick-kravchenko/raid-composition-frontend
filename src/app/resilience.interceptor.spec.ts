import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { API_BASE } from './app.tokens';
import { AuthService } from './auth/auth.service';
import { resilienceInterceptor } from './resilience.interceptor';

const API = 'http://localhost:8000/api/v1';

describe('resilienceInterceptor', () => {
  let client: HttpClient;
  let http: HttpTestingController;
  let auth: { state: ReturnType<typeof signal>; loadSession: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    vi.useFakeTimers();
    auth = {
      state: signal({ status: 'authenticated' }),
      loadSession: vi.fn().mockResolvedValue(undefined),
    };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([resilienceInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE, useValue: API },
        { provide: AuthService, useValue: auth },
      ],
    });
    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  const networkDown = { status: 0, statusText: 'Unknown Error' };

  it('retries a read that failed while the network came back', async () => {
    const result = vi.fn();
    client.get(`${API}/guilds`).subscribe(result);

    http.expectOne(`${API}/guilds`).flush(null, networkDown);
    await vi.advanceTimersByTimeAsync(1000);
    http.expectOne(`${API}/guilds`).flush(null, { status: 503, statusText: 'Unavailable' });
    await vi.advanceTimersByTimeAsync(2000);
    http.expectOne(`${API}/guilds`).flush([{ id: 'g' }]);

    expect(result).toHaveBeenCalledWith([{ id: 'g' }]);
  });

  it('gives up after a few tries and does not retry other failures or writes', async () => {
    const failed = vi.fn();
    client.get(`${API}/guilds`).subscribe({ error: failed });
    http.expectOne(`${API}/guilds`).flush(null, networkDown);
    for (const wait of [1000, 2000, 4000]) {
      await vi.advanceTimersByTimeAsync(wait);
      http.expectOne(`${API}/guilds`).flush(null, networkDown);
    }
    expect(failed).toHaveBeenCalledTimes(1);

    client.get(`${API}/guilds/x`).subscribe({ error: failed });
    http.expectOne(`${API}/guilds/x`).flush(null, { status: 404, statusText: 'Not Found' });
    client.post(`${API}/guilds`, {}).subscribe({ error: failed });
    http.expectOne(`${API}/guilds`).flush(null, networkDown);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(failed).toHaveBeenCalledTimes(3);
  });

  it('checks the session again when the API stops recognising it', () => {
    client.get(`${API}/guilds`).subscribe({ error: () => {} });
    http.expectOne(`${API}/guilds`).flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(auth.loadSession).toHaveBeenCalledTimes(1);

    // The session check itself reporting 401 is how signing out is learnt, not a reason to recheck.
    client.get(`${API}/auth/session`).subscribe({ error: () => {} });
    http.expectOne(`${API}/auth/session`).flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(auth.loadSession).toHaveBeenCalledTimes(1);
  });
});
