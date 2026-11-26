import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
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
      { path: '', component: HomeComponent, pathMatch: 'full' },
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
        // The pane is part of the address; without one, the raid-wide duties every game has.
        path: 'guilds/:id/compositions/:compositionId/assignments',
        pathMatch: 'full',
        redirectTo: ({ params, queryParams }) =>
          inject(Router).createUrlTree(
            [
              '/guilds',
              params['id'],
              'compositions',
              params['compositionId'],
              'assignments',
              'raid-wide',
            ],
            { queryParams },
          ),
      },
      {
        path: 'guilds/:id/compositions/:compositionId/assignments/:tab',
        loadComponent: () =>
          import('./assignments/assignments.component').then((m) => m.AssignmentsComponent),
      },
      {
        path: 'guilds/:id/compositions/:compositionId',
        canDeactivate: [(editor: CompositionEditorComponent | null) => editor?.flush() ?? true],
        loadComponent: () =>
          import('./compositions/composition-editor.component').then(
            (m) => m.CompositionEditorComponent,
          ),
      },
      {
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
