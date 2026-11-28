import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, shareReplay } from 'rxjs';
import { Envelope } from '../models/models';

/** Thin wrapper over HttpClient that unwraps the backend ApiResponse envelope. */
@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);
  private base = '/api';

  get<T>(url: string, params?: Record<string, string | number | boolean | null | undefined>): Observable<T> {
    let p = new HttpParams();
    for (const [k, v] of Object.entries(params ?? {})) if (v !== null && v !== undefined && v !== '') p = p.set(k, String(v));
    return this.http.get<Envelope<T>>(this.base + url, { params: p }).pipe(map(r => r.data));
  }
  private cache = new Map<string, { at: number; obs: Observable<unknown> }>();
  /** GET that is shared and remembered for ttlMs (default 5 min). For public data that rarely changes (categories); avoids repeat calls on every page. */
  getCached<T>(url: string, ttlMs = 300_000): Observable<T> {
    const hit = this.cache.get(url);
    if (hit && Date.now() - hit.at < ttlMs) return hit.obs as Observable<T>;
    const obs = this.get<T>(url).pipe(shareReplay({ bufferSize: 1, refCount: false }));
    this.cache.set(url, { at: Date.now(), obs });
    return obs;
  }
  post<T>(url: string, body: unknown = {}): Observable<T> { return this.http.post<Envelope<T>>(this.base + url, body).pipe(map(r => r.data)); }
  put<T>(url: string, body: unknown = {}): Observable<T> { return this.http.put<Envelope<T>>(this.base + url, body).pipe(map(r => r.data)); }
  patch<T>(url: string, body: unknown = {}): Observable<T> { return this.http.patch<Envelope<T>>(this.base + url, body).pipe(map(r => r.data)); }
  delete<T>(url: string): Observable<T> { return this.http.delete<Envelope<T>>(this.base + url).pipe(map(r => r.data)); }
  upload<T>(url: string, file: File): Observable<T> {
    const fd = new FormData(); fd.append('file', file);
    return this.http.post<Envelope<T>>(this.base + url, fd).pipe(map(r => r.data));
  }
  /** Downloads a protected file with the auth header and opens it in a new tab. */
  openFile(fileId: number, name: string) {
    this.http.get(this.base + '/files/' + fileId, { responseType: 'blob' }).subscribe(blob => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    });
  }
}

export function errMsg(e: unknown): string {
  if (e instanceof HttpErrorResponse) {
    if (e.status === 0) return 'Cannot reach the server. Please check your connection.';
    if (e.status === 429) return 'Too many requests. Please wait a moment and try again.';
    return e.error?.result_code_description || 'Something went wrong. Please try again.';
  }
  return 'Something went wrong. Please try again.';
}
