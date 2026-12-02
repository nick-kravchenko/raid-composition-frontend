import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { AuthService } from './auth/auth.service';
import { DiscordCallbackComponent } from './auth/discord-callback.component';
import { LayoutComponent } from './layout/layout.component';
import { HomeComponent } from './pages/home/home.component';
import { StyleDemoComponent } from './pages/style-demo/style-demo.component';
import type { CompositionEditorComponent } from './compositions/composition-editor.component';

export const routes: Routes = [
  {
    path: 'auth/battlenet/callback',
    title: 'Connecting Battle.net',
    loadComponent: () =>
      import('./auth/battlenet-callback.component').then((m) => m.BattleNetCallbackComponent),
  },
  { path: 'auth/discord/callback', title: 'Signing in', component: DiscordCallbackComponent },
  {
    path: 'discord/install/callback',
    title: 'Connecting Discord',
    loadComponent: () =>
      import('./discord/discord-install-callback.component').then(
        (m) => m.DiscordInstallCallbackComponent,
      ),
  },
  {
    path: '',
    component: LayoutComponent,
    children: [
      {
        path: '',
        component: HomeComponent,
        pathMatch: 'full',
        // Signed-in users land on their guild, or on picking one.
        canActivate: [
          () => {
            const user = inject(AuthService).currentUser();
            if (!user) return true;
            const code = user.selected_guild?.code;
            return inject(Router).createUrlTree(
              code ? ['/guilds', code, 'characters'] : ['/guilds'],
            );
          },
        ],
      },
      {
        path: 'profile',
        title: 'Profile',
        loadComponent: () =>
          import('./pages/profile/profile.component').then((m) => m.ProfileComponent),
      },
      { path: 'style-demo', title: 'Style demo', component: StyleDemoComponent },
      {
        path: 'guilds',
        title: 'Guilds',
        loadComponent: () => import('./guilds/guilds.component').then((m) => m.GuildsComponent),
      },
      {
        // Every page of a guild sits under it, so the guild is loaded once and the address says
        // which guild a link shows.
        path: 'guilds/:id',
        loadComponent: () => import('./guilds/guild.component').then((m) => m.GuildComponent),
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'characters' },
          {
            path: 'characters',
            title: 'Characters',
            loadComponent: () =>
              import('./guilds/guild-characters.component').then((m) => m.GuildCharactersComponent),
          },
          {
            path: 'compositions',
            title: 'Compositions',
            loadComponent: () =>
              import('./compositions/composition-list.component').then(
                (m) => m.CompositionListComponent,
              ),
          },
          {
            path: 'compositions/:compositionId',
            title: 'Composition',
            canDeactivate: [(editor: CompositionEditorComponent | null) => editor?.flush() ?? true],
            loadComponent: () =>
              import('./compositions/composition-editor.component').then(
                (m) => m.CompositionEditorComponent,
              ),
          },
          // Assignments used to live under their composition.
          {
            path: 'compositions/:compositionId/assignments',
            redirectTo: 'assignments/:compositionId',
          },
          {
            path: 'compositions/:compositionId/assignments/:tab',
            redirectTo: 'assignments/:compositionId/:tab',
          },
          {
            path: 'assignments',
            title: 'Assignments',
            data: { section: 'assignments' },
            loadComponent: () =>
              import('./compositions/composition-list.component').then(
                (m) => m.CompositionListComponent,
              ),
          },
          // The pane is part of the address; without one, the raid-wide duties every game has.
          {
            path: 'assignments/:compositionId',
            pathMatch: 'full',
            redirectTo: 'assignments/:compositionId/raid-wide',
          },
          {
            path: 'assignments/:compositionId/:tab',
            title: 'Assignments',
            loadComponent: () =>
              import('./assignments/assignments.component').then((m) => m.AssignmentsComponent),
          },
          {
            path: 'settings',
            title: 'Guild settings',
            loadComponent: () =>
              import('./guilds/guild-settings.component').then((m) => m.GuildSettingsComponent),
          },
        ],
      },
      {
        path: 'bis',
        title: 'Best in slot',
        loadComponent: () => import('./bis/bis.component').then((m) => m.BisComponent),
      },
      // The game used to be part of the address; the picked guild decides it now.
      { path: 'bis/tbc', redirectTo: 'bis' },
      { path: 'bis/forever', redirectTo: 'bis' },
      { path: 'bis/tbc/:spec', redirectTo: 'bis/:spec' },
      { path: 'bis/forever/:spec', redirectTo: 'bis/:spec' },
      {
        path: 'bis/:spec',
        title: 'Best in slot',
        loadComponent: () => import('./bis/bis.component').then((m) => m.BisComponent),
      },
      {
        path: 'characters/:id',
        title: 'Character',
        loadComponent: () =>
          import('./characters/character-detail.component').then((m) => m.CharacterDetailComponent),
      },
    ],
  },
];
