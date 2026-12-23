import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { Api } from './api';

/** When a session ends while the site is open, the user goes to the login page and then back to where they were. */
export const sessionInterceptor: HttpInterceptorFn = (request, next) => {
  const api = inject(Api);
  const router = inject(Router);
  return next(request).pipe(
    tap({
      error: (error: unknown) => {
        const ended = error instanceof HttpErrorResponse && error.error?.code === 'NOT_SIGNED_IN';
        if (!ended || !api.user()) return;
        api.user.set(null);
        void router.navigate(['/login'], { queryParams: { returnTo: router.url, ended: true } });
      },
    }),
  );
};
