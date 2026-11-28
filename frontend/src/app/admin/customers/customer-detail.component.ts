import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api, errMsg } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { Address } from '../../core/models/models';
import { InrPipe } from '../../shared/inr.pipe';
import { statusClass } from '../../shared/util';

interface CustDetail { customer_id: number; full_name: string | null; email: string | null; mobile: string | null; is_active: boolean; created_at: string; addresses: Address[]; orders: { order_id: number; order_number: string; status: string; payment_status: string; total_amount: number; created_at: string }[]; }

@Component({
  selector: 'app-admin-customer-detail',
  imports: [RouterLink, DatePipe, InrPipe],
  template: `@if (!c()) { <div class="spinner"></div> } @else {
  <p class="small"><a routerLink="/admin/customers">&larr; Customers</a></p>
  <div class="row between"><h1>{{ c()!.full_name || 'Customer #' + c()!.customer_id }}</h1><button class="btn" [class.danger]="c()!.is_active" (click)="toggle()">{{ c()!.is_active ? 'Disable account' : 'Enable account' }}</button></div>
  <div class="grid cols-2"><section class="card"><h3>Details</h3><dl class="kv"><dt>Mobile</dt><dd>{{ c()!.mobile || '-' }}</dd><dt>Email</dt><dd>{{ c()!.email || '-' }}</dd><dt>Joined</dt><dd>{{ c()!.created_at | date:'dd MMM yyyy' }}</dd>
    <dt>Status</dt><dd><span class="badge" [class]="c()!.is_active ? 'on' : 'off'">{{ c()!.is_active ? 'Active' : 'Disabled' }}</span></dd></dl></section>
    <section class="card"><h3>Addresses</h3>@for (a of c()!.addresses; track a.address_id) { <p class="small"><strong>{{ a.label }}</strong>{{ a.is_default ? ' (default)' : '' }}: {{ a.line1 }}, {{ a.city }}, {{ a.state }} {{ a.pincode }}</p> } @empty { <p class="muted small">No saved addresses.</p> }</section></div>
  <section class="card" style="margin-top:1rem"><h3>Order history</h3>@if (!c()!.orders.length) { <p class="muted">No orders yet.</p> } @else {
    <div class="table-wrap"><table><thead><tr><th>Order</th><th>Date</th><th>Status</th><th>Payment</th><th class="num">Total</th></tr></thead><tbody>
    @for (o of c()!.orders; track o.order_id) { <tr><td><a [routerLink]="['/admin/orders', o.order_id]">{{ o.order_number }}</a></td><td>{{ o.created_at | date:'dd MMM yyyy' }}</td><td><span class="badge" [class]="cls(o.status)">{{ o.status }}</span></td><td><span class="badge" [class]="o.payment_status">{{ o.payment_status }}</span></td><td class="num">{{ o.total_amount | inr }}</td></tr> }</tbody></table></div> }</section> }`
})
export class AdminCustomerDetailComponent {
  private api = inject(Api); private route = inject(ActivatedRoute); private toast = inject(ToastService);
  c = signal<CustDetail | null>(null); cls = statusClass; private id = this.route.snapshot.paramMap.get('id');
  constructor() { this.api.get<CustDetail>('/admin/customers/' + this.id).subscribe(c => this.c.set(c)); }
  toggle() { const c = this.c()!; this.api.put(`/admin/customers/${this.id}/status`, { is_active: !c.is_active }).subscribe({ next: () => { this.c.set({ ...c, is_active: !c.is_active }); this.toast.show('Account status updated'); }, error: e => this.toast.error(errMsg(e)) }); }
}
