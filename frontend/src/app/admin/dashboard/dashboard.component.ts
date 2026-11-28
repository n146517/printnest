import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/services/api.service';
import { InrPipe } from '../../shared/inr.pipe';
import { statusClass } from '../../shared/util';

interface Dash { total_customers: number; total_products: number; total_categories: number; total_orders: number; pending_orders: number; processing_orders: number; completed_orders: number; cancelled_orders: number; total_revenue: number; paid_revenue: number; revenue_30_days: number; recent_orders: { order_id: number; order_number: string; customer_name: string; status: string; payment_status: string; total_amount: number; created_at: string }[]; }

@Component({
  selector: 'app-admin-dashboard',
  imports: [RouterLink, DatePipe, InrPipe],
  template: `<h1>Dashboard</h1>
  @if (!d()) { <div class="spinner"></div> } @else {
  <div class="grid cols-stats">@for (s of stats(); track s.l) { <a class="card stat" [routerLink]="s.link" [queryParams]="s.q"><span class="small muted">{{ s.l }}</span><strong>{{ s.v }}</strong></a> }</div>
  <div class="grid cols-3" style="margin-top:1rem">
    <div class="card"><span class="small muted">Total revenue (excl. cancelled)</span><div class="price big">{{ d()!.total_revenue | inr }}</div></div>
    <div class="card"><span class="small muted">Payments received</span><div class="price big">{{ d()!.paid_revenue | inr }}</div></div>
    <div class="card"><span class="small muted">Last 30 days</span><div class="price big">{{ d()!.revenue_30_days | inr }}</div></div></div>
  <div class="card" style="margin-top:1rem"><div class="row between"><h3>Recent orders</h3><a routerLink="/admin/orders">View all</a></div>
    <div class="table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Status</th><th>Payment</th><th class="num">Total</th></tr></thead><tbody>
      @for (o of d()!.recent_orders; track o.order_id) { <tr><td><a [routerLink]="['/admin/orders', o.order_id]">{{ o.order_number }}</a></td><td>{{ o.customer_name }}</td><td>{{ o.created_at | date:'dd MMM, h:mm a' }}</td>
        <td><span class="badge" [class]="cls(o.status)">{{ o.status }}</span></td><td><span class="badge" [class]="o.payment_status">{{ o.payment_status }}</span></td><td class="num">{{ o.total_amount | inr }}</td></tr> }</tbody></table></div></div> }`,
  styles: [`.stat{display:flex;flex-direction:column;color:var(--text);text-decoration:none!important}.stat strong{font-size:1.8rem}.big{font-size:1.5rem}`]
})
export class DashboardComponent {
  private api = inject(Api); d = signal<Dash | null>(null); cls = statusClass;
  constructor() { this.api.get<Dash>('/admin/dashboard').subscribe(d => this.d.set(d)); }
  stats() { const d = this.d()!; return [
    { l: 'Total customers', v: d.total_customers, link: '/admin/customers', q: {} }, { l: 'Total products', v: d.total_products, link: '/admin/products', q: {} },
    { l: 'Total categories', v: d.total_categories, link: '/admin/categories', q: {} }, { l: 'Total orders', v: d.total_orders, link: '/admin/orders', q: {} },
    { l: 'Pending orders', v: d.pending_orders, link: '/admin/orders', q: { status: 'Pending' } }, { l: 'Processing orders', v: d.processing_orders, link: '/admin/orders', q: {} },
    { l: 'Completed orders', v: d.completed_orders, link: '/admin/orders', q: { status: 'Delivered' } }, { l: 'Cancelled orders', v: d.cancelled_orders, link: '/admin/orders', q: { status: 'Cancelled' } }]; }
}
