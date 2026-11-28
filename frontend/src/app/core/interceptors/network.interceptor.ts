import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize, tap } from 'rxjs';
import { NetworkService } from '../services/network.service';

/** Feeds the progress bar and flags failed requests (network down, server error). */
export const networkInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api')) return next(req);
  const net = inject(NetworkService); net.start();
  return next(req).pipe(
    tap({ error: (e: HttpErrorResponse) => { if (e.status === 0 || e.status >= 500) net.failed(); } }),
    finalize(() => net.end()));
};