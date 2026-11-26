import { Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'app-pager',
  template: `@if (totalPages() > 1) {
    <div class="pager"><button class="btn ghost sm" [disabled]="page() <= 1" (click)="go.emit(page() - 1)">&laquo; Prev</button>
    <span class="small">Page {{ page() }} of {{ totalPages() }}</span>
    <button class="btn ghost sm" [disabled]="page() >= totalPages()" (click)="go.emit(page() + 1)">Next &raquo;</button></div> }`
})
export class PagerComponent {
  page = input.required<number>(); size = input.required<number>(); total = input.required<number>();
  go = output<number>();
  totalPages = computed(() => Math.max(1, Math.ceil(this.total() / this.size())));
}
