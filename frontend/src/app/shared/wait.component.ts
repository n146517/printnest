import { Component, OnDestroy, inject, signal, effect } from '@angular/core';
import { NetworkService } from '../core/services/network.service';

/**
 * Loading indicator that cannot hang: after 8 seconds, or as soon as a request fails, it turns into a message with a Retry button.
 * Retry reloads the page.
 */
@Component({
  selector: 'app-wait',
  template: `
  @if (!stuck()) { <div class="ld"><div class="spinner"></div></div> }
  @else { <div class="fail card" role="alert"><div class="ico">&#9888;</div><h3>This is taking longer than expected</h3>
    <p class="muted">Please check your internet connection and try again.</p><button class="btn" (click)="again()">Try again</button></div> }`,
  styles: [`.ld{display:grid;place-items:center;min-height:30vh}.fail{max-width:420px;margin:2rem auto;text-align:center}.ico{font-size:2rem}`]
})
export class WaitComponent implements OnDestroy {
  private net = inject(NetworkService); stuck = signal(false);
  private since = Date.now(); private t = setTimeout(() => this.stuck.set(true), 8000);
  constructor() { effect(() => { if (this.net.lastFailure() > this.since) this.stuck.set(true); }); }
  again() { this.stuck.set(false); this.since = Date.now(); clearTimeout(this.t); this.t = setTimeout(() => this.stuck.set(true), 8000); location.reload(); }
  ngOnDestroy() { clearTimeout(this.t); }
}