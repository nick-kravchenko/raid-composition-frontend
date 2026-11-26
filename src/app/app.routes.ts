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
    loadComponent: () =>
      import('./auth/battlenet-callback.component').then((m) => m.BattleNetCallbackComponent),
  },
  { path: 'auth/discord/callback', component: DiscordCallbackComponent },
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
        loadComponent: () =>
          import('./pages/profile/profile.component').then((m) => m.ProfileComponent),
      },
      { path: 'style-demo', component: StyleDemoComponent },
      {
        path: 'guilds',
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
            loadComponent: () =>
              import('./guilds/guild-characters.component').then((m) => m.GuildCharactersComponent),
          },
          {
            path: 'compositions',
            loadComponent: () =>
              import('./compositions/composition-list.component').then(
                (m) => m.CompositionListComponent,
              ),
          },
          {
            path: 'compositions/:compositionId',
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
            loadComponent: () =>
              import('./assignments/assignments.component').then((m) => m.AssignmentsComponent),
          },
          {
            path: 'settings',
            loadComponent: () =>
              import('./guilds/guild-settings.component').then((m) => m.GuildSettingsComponent),
          },
        ],
      },
      {
        path: 'characters/:id',
        loadComponent: () =>
          import('./characters/character-detail.component').then((m) => m.CharacterDetailComponent),
      },
    ],
  },
];
