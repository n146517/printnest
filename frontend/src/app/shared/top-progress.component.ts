import { Component, effect, inject, signal } from '@angular/core';
import { NetworkService } from '../core/services/network.service';

/** Thin bar at the very top while the app is talking to the server. It never blocks the page. */
@Component({
  selector: 'app-top-progress',
  template: `@if (show()) { <div class="bar" role="progressbar" aria-label="Loading"><i></i></div> }`,
  styles: [`.bar{position:fixed;top:0;left:0;right:0;height:3px;z-index:1000;pointer-events:none;overflow:hidden;background:rgba(124,58,237,.12)}
  i{display:block;height:100%;width:40%;background:linear-gradient(90deg,#7c3aed,#db2777,#f97316);border-radius:3px;animation:slide 1s ease-in-out infinite}
  @keyframes slide{0%{transform:translateX(-100%)}100%{transform:translateX(280%)}}`]
})
export class TopProgressComponent {
  private net = inject(NetworkService); show = signal(false); private t?: ReturnType<typeof setTimeout>;
  constructor() {
    // Appears only if a request takes longer than 200 ms, so quick (cached) calls cause no flicker.
    effect(() => {
      const busy = this.net.pending() > 0; clearTimeout(this.t);
      if (busy) this.t = setTimeout(() => this.show.set(true), 200); else this.show.set(false);
    });
  }
}