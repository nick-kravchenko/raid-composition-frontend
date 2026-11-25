import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_BASE } from './app.tokens';
import { BattleNetService } from './battlenet.service';
describe('BattleNetService', () => {
  let service: BattleNetService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE, useValue: '/api/v1' },
      ],
    });
    service = TestBed.inject(BattleNetService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('requests safe connection status with session credentials', () => {
    service.status().subscribe();
    const req = http.expectOne('/api/v1/auth/battlenet');
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBe(true);
    req.flush({ connected: false, imports: [] });
  });
  it('submits only the opaque discovery ID for guild import', () => {
    service.importGuild('opaque').subscribe();
    const req = http.expectOne('/api/v1/guilds/import');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ discovery_id: 'opaque' });
    expect(req.request.withCredentials).toBe(true);
    req.flush({ guild_id: 'guild', imported_count: 1, failed_count: 0, state: 'succeeded' });
  });
  it('passes cancellation state to the authenticated callback', () => {
    service.callback({ state: 'state', error: 'access_denied' }).subscribe();
    const req = http.expectOne('/api/v1/auth/battlenet/callback');
    expect(req.request.body).toEqual({ state: 'state', error: 'access_denied' });
    expect(req.request.withCredentials).toBe(true);
    req.flush({ connected: false, imports: [] });
  });
});
