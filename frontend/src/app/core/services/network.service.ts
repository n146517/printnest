import { Injectable, signal } from '@angular/core';

/** Tracks in-flight API calls (for the top progress bar) and the time of the last failed call (so spinners can turn into a retry message). */
@Injectable({ providedIn: 'root' })
export class NetworkService {
  readonly pending = signal(0);
  readonly lastFailure = signal(0);
  start() { this.pending.update(n => n + 1); }
  end() { this.pending.update(n => Math.max(0, n - 1)); }
  failed() { this.lastFailure.set(Date.now()); }
}