import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

/** Adds the JWT to API calls and signs the user out when the server rejects the token. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.token;
  const authed = token && req.url.startsWith('/api') ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  return next(authed).pipe(catchError((e: HttpErrorResponse) => {
    if (e.status === 401 && token && !req.url.includes('/auth/otp')) {
      const admin = auth.isAdmin();
      auth.logout(false);
      router.navigate([admin ? '/admin/login' : '/login'], { queryParams: { returnUrl: router.url } });
    }
    return throwError(() => e);
  }));
};
