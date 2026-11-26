import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import { API_BASE } from './app.tokens';
import { GuildService } from './guild.service';

const API = 'http://localhost:8000/api/v1';

const stubGuild = {
  id: 'guild-1',
  name: 'The Mighty',
  realm: 'Silvermoon',
  region: 'eu' as const,
  faction: 'alliance' as const,
  created_at: '2026-05-01T00:00:00Z',
  updated_at: '2026-05-01T00:00:00Z',
  deleted_at: null,
  membership_role: 'admin' as const,
};

const stubMember = {
  user_id: 'user-1',
  role: 'raider' as const,
  discord: {
    id: 'discord-1',
    username: 'raider',
    global_name: 'Raid Leader',
    avatar_url: 'https://cdn.example.test/avatar.png',
  },
  created_at: '2026-05-01T00:00:00Z',
  updated_at: '2026-05-01T00:00:00Z',
};

describe('GuildService', () => {
  let service: GuildService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE, useValue: 'http://localhost:8000/api/v1' },
      ],
    });
    service = TestBed.inject(GuildService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('listGuilds: GET /guilds with credentials, returns unwrapped guilds array', async () => {
    const result = firstValueFrom(service.listGuilds());

    const req = http.expectOne(`${API}/guilds`);
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBe(true);
    req.flush({ guilds: [stubGuild] });

    await expect(result).resolves.toEqual([stubGuild]);
  });

  it('resolveGuild: looks a short code up and passes an older id straight through', async () => {
    const byCode = firstValueFrom(service.resolveGuild('x7kp2q'));
    http.expectOne(`${API}/guilds/by-code/x7kp2q`).flush({ guild: stubGuild });
    await expect(byCode).resolves.toEqual(stubGuild);

    const id = 'b37e1fc5-d79a-4a74-823a-faae53e519a2';
    const byId = firstValueFrom(service.resolveGuild(id));
    http.expectOne(`${API}/guilds/${id}`).flush({ guild: stubGuild });
    await expect(byId).resolves.toEqual(stubGuild);
  });

  it('getGuild: GET /guilds/:id with credentials, returns unwrapped guild', async () => {
    const result = firstValueFrom(service.getGuild('guild-1'));

    const req = http.expectOne(`${API}/guilds/guild-1`);
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBe(true);
    req.flush({ guild: stubGuild });

    await expect(result).resolves.toEqual(stubGuild);
  });

  it('listMembers: GET /guilds/:id/members with credentials, returns unwrapped members array', async () => {
    const result = firstValueFrom(service.listMembers('guild-1'));

    const req = http.expectOne(`${API}/guilds/guild-1/members`);
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBe(true);
    req.flush({ members: [stubMember] });

    await expect(result).resolves.toEqual([stubMember]);
  });

  it('promoteMember: PATCH /guilds/:id/members/:userId with credentials, returns unwrapped member', async () => {
    const result = firstValueFrom(service.promoteMember('guild-1', 'user-1', 'officer'));

    const req = http.expectOne(`${API}/guilds/guild-1/members/user-1`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.body).toEqual({ role: 'officer' });
    req.flush({ member: { ...stubMember, role: 'officer' } });

    await expect(result).resolves.toEqual({ ...stubMember, role: 'officer' });
  });
});
