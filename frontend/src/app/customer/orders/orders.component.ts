import { WaitComponent } from '../../shared/wait.component';
import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/services/api.service';
import { OrderSummary, Paged } from '../../core/models/models';
import { InrPipe } from '../../shared/inr.pipe';
import { PagerComponent } from '../../shared/pager.component';
import { statusClass } from '../../shared/util';

@Component({
  selector: 'app-orders',
  imports: [WaitComponent, RouterLink, DatePipe, InrPipe, PagerComponent],
  template: `
  <div class="container section"><div class="page-title"><h1>My Orders</h1></div>
  @if (loading()) { <app-wait /> }
  @else if (!d()?.items?.length) { <div class="card empty"><h3>No orders yet</h3><a routerLink="/products" class="btn">Start shopping</a></div> }
  @else { <div class="stack">@for (o of d()!.items; track o.order_id) {
    <a class="card o" [routerLink]="['/orders', o.order_id]">
      <div class="row between"><strong>{{ o.order_number }}</strong><span class="badge" [class]="cls(o.status)">{{ o.status }}</span></div>
      <p class="small muted">{{ o.summary }}</p>
      <div class="row between small"><span class="muted">{{ o.created_at | date:'dd MMM yyyy, h:mm a' }} | Payment: {{ o.payment_status }}</span><span class="price">{{ o.total_amount | inr }}</span></div>
    </a> }</div>
    <app-pager [page]="d()!.page" [size]="d()!.page_size" [total]="d()!.total_count" (go)="load($event)" /> }
  </div>`,
  styles: [`.o{display:block;color:var(--text);text-decoration:none!important}.o:hover{border-color:var(--primary)}`]
})
export class OrdersComponent {
  private api = inject(Api); d = signal<Paged<OrderSummary> | null>(null); loading = signal(true); cls = statusClass;
  constructor() { this.load(1); }
  load(p: number) { this.loading.set(true); this.api.get<Paged<OrderSummary>>('/orders', { page: p, pageSize: 10 }).subscribe({ next: d => { this.d.set(d); this.loading.set(false); }, error: () => this.loading.set(false) }); }
}
