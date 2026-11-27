import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { PLATFORM_ID, inject } from '@angular/core';
import { Observable, catchError, fromEvent, retry, take, throwError, timer } from 'rxjs';

import { API_BASE } from './app.tokens';
import { AuthService } from './auth/auth.service';

/** Statuses a request can meet while the network wakes up or the API restarts. */
const TRANSIENT = new Set([0, 502, 503, 504]);
const RETRY_DELAYS_MS = [1000, 2000, 4000];

/**
 * A tab left open for long resumes on a network that may not be back yet (sleep, Wi-Fi, VPN) or on
 * an API mid-deploy. Reads are retried until that settles instead of failing the page, and an API
 * that no longer knows the session signs the app out instead of failing every later request.
 */
export const resilienceInterceptor: HttpInterceptorFn = (req, next) => {
  const apiBase = inject(API_BASE);
  if (!isPlatformBrowser(inject(PLATFORM_ID)) || !req.url.startsWith(apiBase)) {
    return next(req);
  }
  const auth = inject(AuthService);
  const window = inject(DOCUMENT).defaultView;
  const isRead = req.method === 'GET' || req.method === 'HEAD';
  const isSessionCheck = req.url.startsWith(`${apiBase}/auth/`);

  return next(req).pipe(
    retry({
      count: isRead ? RETRY_DELAYS_MS.length : 0,
      delay: (error: unknown, attempt: number) => {
        if (!(error instanceof HttpErrorResponse) || !TRANSIENT.has(error.status)) {
          return throwError(() => error);
        }
        return window && !window.navigator.onLine
          ? (fromEvent(window, 'online').pipe(take(1)) as Observable<unknown>)
          : timer(RETRY_DELAYS_MS[attempt - 1]);
      },
    }),
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !isSessionCheck &&
        auth.state().status === 'authenticated'
      ) {
        void auth.loadSession().catch(() => {});
      }
      return throwError(() => error);
    }),
  );
};
