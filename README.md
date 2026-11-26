# Raid Composition Frontend

Angular 21 frontend for building and managing raid compositions.

## Authentication

The frontend talks to the backend at `http://localhost:8000/api/v1` during local development.

- Click `Login with Discord` in the header to start OAuth.
- Discord returns to `/auth/discord/callback`.
- After sign-in, the header shows the Discord profile and exposes a logout action in the user menu.
- Session and OAuth requests use browser credentials so the backend can manage cookie-backed auth.

## Stack

- **Angular 21** with SSR (`@angular/ssr`)
- **TypeScript 5.9**
- **Vitest** for unit tests
- **Prettier** for formatting

## Development

```bash
npm start        # dev server at http://localhost:4200
npm run build    # production build → dist/
npm test         # run unit tests with Vitest
```

SSR server (after build):

```bash
npm run serve:ssr:raid-composition-frontend
```

## Docker

Docker images use Node 24 (`node:24-slim`). Runtime configuration is read from `.env`.

Create local environment values from the example file:

```bash
cp .env.example .env
```

Production SSR server:

```bash
docker compose up app --build
```

The production service is available at `http://localhost:4000` by default. Change `APP_HOST_PORT` and `APP_CONTAINER_PORT` in `.env` if you need a different port. `APP_ALLOWED_HOSTS` is passed to Angular SSR as `NG_ALLOWED_HOSTS`.

Development server with Compose Watch:

```bash
docker compose up --watch app-dev --build
```

The development service is available at `http://localhost:4200` by default. Compose Watch syncs source changes into `/app` and ignores `node_modules/`, `dist/`, `.angular/`, and `.git/`. If dependencies change, rebuild the dev image.

Stop containers:

```bash
docker compose down
```

### Environment Variables

| Variable             | Default               | Purpose                                                         |
| -------------------- | --------------------- | --------------------------------------------------------------- |
| `APP_PROTOCOL`       | `http`                | Public protocol metadata for the app container.                 |
| `APP_DOMAIN`         | `localhost`           | Public domain metadata for the production app container.        |
| `APP_NODE_ENV`       | `production`          | `NODE_ENV` value for the production app container.              |
| `APP_HOST_PORT`      | `4000`                | Host port mapped to the production container.                   |
| `APP_CONTAINER_PORT` | `4000`                | Port the SSR server listens on inside the production container. |
| `APP_ALLOWED_HOSTS`  | `localhost,127.0.0.1` | Angular SSR allowed hosts.                                      |
| `DEV_DOMAIN`         | `localhost`           | Public domain metadata for the dev container.                   |
| `DEV_HOST_PORT`      | `4200`                | Host port mapped to the dev container.                          |
| `DEV_CONTAINER_PORT` | `4200`                | Port Angular dev server listens on inside the dev container.    |
| `DEV_POLL_INTERVAL`  | `500`                 | File-watch polling interval in milliseconds.                    |

## CI/CD

Docker image publishing is handled by `.github/workflows/docker.yml`.

The workflow runs on:

- pushes to `main`
- pull requests targeting `main`
- published GitHub releases

Before building the Docker image, CI runs:

```bash
npm ci
npm test -- --watch=false
npm run build
```

Images are built for `linux/amd64` and published to:

- Docker Hub: `docker.io/<DOCKERHUB_USERNAME>/raid-composition-frontend`
- GHCR: `ghcr.io/<owner>/raid-composition-frontend`

Required repository secrets:

| Secret               | Purpose                                                    |
| -------------------- | ---------------------------------------------------------- |
| `DOCKERHUB_USERNAME` | Docker Hub namespace and login username.                   |
| `DOCKERHUB_TOKEN`    | Docker Hub access token for publishing and PR tag cleanup. |

GHCR publishing uses the built-in `GITHUB_TOKEN`.

Published tags:

| Event                                  | Tags                                  |
| -------------------------------------- | ------------------------------------- |
| `push` to `main`                       | `latest`, `edge-main`, `sha-<commit>` |
| same-repository pull request           | `pr-<number>`                         |
| published release `vMAJOR.MINOR.PATCH` | `<version>`, `<major>.<minor>`        |

When a same-repository pull request is closed, the workflow removes the matching `pr-<number>` tag from Docker Hub and GHCR. Docker Scout reports high vulnerabilities and fails the workflow on critical vulnerabilities after publishing.

## Guild Management

Guilds and rosters are imported from Battle.net (EU TBC Anniversary and WoW Forever). Connect Battle.net on the profile page, then import a discovered guild on `/guilds`. There is no manual guild or character creation.

### Routes

| Route | Description |
| --- | --- |
| `/` | Signed in: opens the picked guild's Characters, or `/guilds` when none is picked |
| `/guilds` | List guilds the current user belongs to; discover and import guilds |
| `/auth/battlenet/callback` | Completes Battle.net linking and returns to the profile |
| `/guilds/:code` | Redirects to `characters`. Older links with the guild id open the same page and settle on the code. Opening a guild makes it the picked one. |
| `/guilds/:code/characters` | Roster by class with search and role filters |
| `/guilds/:code/compositions` | Compositions; each opens the editor. Admins and officers create and delete them. |
| `/guilds/:code/compositions/:number` | Composition editor, with a link to its assignments. Only characters at the level cap (70 TBC Anniversary, 60 WoW Forever) are offered. |
| `/guilds/:code/assignments` | The same compositions; each opens its assignments |
| `/guilds/:code/assignments/:number/:pane` | Assignments of one composition, with a link back to the composition |
| `/guilds/:code/settings` | Guild data, members and applicants, roster sync, main/alt by in-game rank |

The header's guild picker switches guilds (kept with the account, so every device opens the same one), opens the picked guild's settings and leads to importing another guild. Its Characters, Compositions and Assignments links follow the picked guild. On phones the picker heads the menu.

### Roles

| Role | Permissions |
| --- | --- |
| `admin` | Everything officers can do, plus promote applicants to raider or officer, reject applicants, update/delete guild |
| `officer` | Edit rank mappings, trigger a roster sync, release unverified character owners |
| `raider` | View guild and member list |
| `applicant` | View guild |

In-game guild ranks set site roles on every complete roster refresh: the two highest ranks become `admin`, other members `raider`. Roles granted on the site are kept independently of in-game ranks.

### Import a guild

`POST /api/v1/guilds/import` with the `discovery_id` of a suggestion from `GET /api/v1/guilds/discovery`. If you are the manually assigned admin of a site guild that matches, the import attaches to it and its compositions keep working; otherwise it creates a new site guild, and matching characters move there and leave the compositions of their previous site guild. The server rechecks character ownership and requires one of the two highest in-game ranks. Roster characters that conflict with existing records are skipped and reported; guild leaders can release an owner Battle.net has not verified; spec, role and main/alt stay editable. Spec and role follow the talents imported with the roster until someone chooses a spec; choosing Automatic follows them again. Leaders name in-game ranks and map them to main or alt per game on the guild page; a character set to Main or Alt by hand ignores the mapping until it is set back to Automatic.

### Member promotion

Admin sees **Promote to Raider** / **Promote to Officer** buttons next to each applicant. Calls `PATCH /api/v1/guilds/:id/members/:user_id`.

## Assignments

`/guilds/:code/compositions/:number/assignments/:pane` (for example `/guilds/x7kp2q/compositions/4/assignments/bt?raid=2`) shows who does what, worked out from the composition's groups, classes, specs and roles. Nothing is stored: change the composition and the assignments follow. Raid-wide duties cover both games; boss plans cover Gruul and Magtheridon, Serpentshrine Cavern, Tempest Keep, Mount Hyjal and Black Temple for TBC Anniversary, and Blackwing Lair for WoW Forever. Without a pane the address opens `raid-wide`. Notes are copied for the MRT addon.

## Project Structure

```
src/
├── app/
│   ├── guild.models.ts      # shared guild interfaces and union types
│   ├── guild.service.ts     # guild API client (GuildService)
│   ├── csrf.interceptor.ts  # attaches X-CSRF-Token to mutating requests
│   ├── guilds/              # /guilds and /guilds/:id components
│   ├── assignments/         # raid and boss duties derived from a composition
│   ├── layout/              # shell layout with header/footer
│   └── pages/
│       ├── home/            # landing page
│       └── style-demo/      # component/style showcase
├── assets/
└── styles/                  # global SCSS
```

## Code Generation

```bash
ng generate component component-name
ng generate --help       # full list of schematics
```
