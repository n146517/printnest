import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api } from '../../core/services/api.service';
import { ORDER_STATUSES, OrderSummary, PAYMENT_STATUSES, Paged } from '../../core/models/models';
import { InrPipe } from '../../shared/inr.pipe';
import { PagerComponent } from '../../shared/pager.component';
import { statusClass } from '../../shared/util';

@Component({
  selector: 'app-admin-orders',
  imports: [FormsModule, RouterLink, DatePipe, InrPipe, PagerComponent],
  template: `<h1>Orders</h1>
  <form class="card filt" (ngSubmit)="search()">
    <input class="form-control" name="q" [(ngModel)]="q" placeholder="Order no, customer, mobile, email" aria-label="Search orders">
    <select class="form-control" name="st" [(ngModel)]="status" aria-label="Status"><option value="">All statuses</option>@for (s of statuses; track s) { <option>{{ s }}</option> }</select>
    <select class="form-control" name="ps" [(ngModel)]="pay" aria-label="Payment"><option value="">All payments</option>@for (s of pays; track s) { <option>{{ s }}</option> }</select>
    <input class="form-control" type="date" name="f" [(ngModel)]="from" aria-label="From date"><input class="form-control" type="date" name="t" [(ngModel)]="to" aria-label="To date">
    <button class="btn">Filter</button></form>
  @if (loading()) { <div class="spinner"></div> } @else if (!d()?.items?.length) { <div class="card empty">No orders found.</div> } @else {
  <div class="card"><div class="table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Status</th><th>Payment</th><th class="num">Total</th></tr></thead><tbody>
    @for (o of d()!.items; track o.order_id) { <tr><td><a [routerLink]="['/admin/orders', o.order_id]">{{ o.order_number }}</a></td><td>{{ o.customer_name }}<div class="small muted">{{ o.customer_mobile }}</div></td>
      <td>{{ o.created_at | date:'dd MMM yyyy, h:mm a' }}</td><td><span class="badge" [class]="cls(o.status)">{{ o.status }}</span></td>
      <td>{{ o.payment_method }} <span class="badge" [class]="o.payment_status">{{ o.payment_status }}</span></td><td class="num">{{ o.total_amount | inr }}</td></tr> }</tbody></table></div></div>
  <app-pager [page]="d()!.page" [size]="d()!.page_size" [total]="d()!.total_count" (go)="load($event)" /> }`,
  styles: [`.filt{display:grid;grid-template-columns:2fr 1fr 1fr 1fr 1fr auto;gap:.6rem;margin:1rem 0}@media (max-width:1000px){.filt{grid-template-columns:1fr 1fr}}@media (max-width:520px){.filt{grid-template-columns:1fr}}`]
})
export class AdminOrdersComponent {
  private api = inject(Api); route = inject(ActivatedRoute);
  d = signal<Paged<OrderSummary> | null>(null); loading = signal(true); statuses = ORDER_STATUSES; pays = PAYMENT_STATUSES; cls = statusClass;
  q = ''; status = this.route.snapshot.queryParamMap.get('status') ?? ''; pay = ''; from = ''; to = '';
  constructor() { this.load(1); }
  search() { this.load(1); }
  load(page: number) {
    this.loading.set(true);
    this.api.get<Paged<OrderSummary>>('/admin/orders', { q: this.q, status: this.status, paymentStatus: this.pay, fromDate: this.from, toDate: this.to, page, pageSize: 15 })
      .subscribe({ next: d => { this.d.set(d); this.loading.set(false); }, error: () => this.loading.set(false) });
  }
}
