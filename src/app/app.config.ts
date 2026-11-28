import { DOCUMENT } from '@angular/common';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  APP_INITIALIZER,
  ApplicationConfig,
  inject,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  provideClientHydration,
  withEventReplay,
  withNoIncrementalHydration,
} from '@angular/platform-browser';
import { TitleStrategy, provideRouter, withNavigationErrorHandler } from '@angular/router';

import { routes } from './app.routes';
import { API_BASE, browserApiBase } from './app.tokens';
import { AuthService } from './auth/auth.service';
import { csrfInterceptor } from './csrf.interceptor';
import { resilienceInterceptor } from './resilience.interceptor';
import { AppTitleStrategy } from './page-title';
import { handleStaleBuild } from './stale-build';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // A tab left open across a deploy reloads instead of failing on chunks the deploy removed.
    provideRouter(routes, withNavigationErrorHandler(handleStaleBuild)),
    { provide: TitleStrategy, useClass: AppTitleStrategy },
    provideClientHydration(withEventReplay(), withNoIncrementalHydration()),
    provideHttpClient(withFetch(), withInterceptors([resilienceInterceptor, csrfInterceptor])),
    { provide: API_BASE, useFactory: () => browserApiBase(inject(DOCUMENT).location) },
    {
      provide: APP_INITIALIZER,
      useFactory: (auth: AuthService) => () => auth.loadSession().catch(() => {}),
      deps: [AuthService],
      multi: true,
    },
  ],
};
