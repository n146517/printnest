import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, errMsg } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { Paged } from '../../core/models/models';
import { InrPipe } from '../../shared/inr.pipe';
import { PagerComponent } from '../../shared/pager.component';

interface Cust { customer_id: number; full_name: string | null; email: string | null; mobile: string | null; is_active: boolean; created_at: string; order_count: number; total_spent: number; }

@Component({
  selector: 'app-admin-customers',
  imports: [FormsModule, RouterLink, DatePipe, InrPipe, PagerComponent],
  template: `<h1>Customers</h1>
  <form class="card row" (ngSubmit)="load(1)"><input class="form-control grow" name="q" [(ngModel)]="q" placeholder="Search by name, mobile or email" aria-label="Search customers"><button class="btn">Search</button></form>
  @if (loading()) { <div class="spinner"></div> } @else if (!d()?.items?.length) { <div class="card empty" style="margin-top:1rem">No customers found.</div> } @else {
  <div class="card" style="margin-top:1rem"><div class="table-wrap"><table><thead><tr><th>Customer</th><th>Contact</th><th>Joined</th><th class="num">Orders</th><th class="num">Spent</th><th>Status</th><th></th></tr></thead><tbody>
    @for (c of d()!.items; track c.customer_id) { <tr><td><a [routerLink]="['/admin/customers', c.customer_id]">{{ c.full_name || '(not set)' }}</a></td><td>{{ c.mobile }}<div class="small muted">{{ c.email }}</div></td>
      <td>{{ c.created_at | date:'dd MMM yyyy' }}</td><td class="num">{{ c.order_count }}</td><td class="num">{{ c.total_spent | inr }}</td>
      <td><span class="badge" [class]="c.is_active ? 'on' : 'off'">{{ c.is_active ? 'Active' : 'Disabled' }}</span></td>
      <td class="num"><button class="btn ghost sm" (click)="toggle(c)">{{ c.is_active ? 'Disable' : 'Enable' }}</button></td></tr> }</tbody></table></div></div>
  <app-pager [page]="d()!.page" [size]="d()!.page_size" [total]="d()!.total_count" (go)="load($event)" /> }`,
  styles: [`.grow{flex:1;min-width:200px}`]
})
export class AdminCustomersComponent {
  private api = inject(Api); private toast = inject(ToastService);
  d = signal<Paged<Cust> | null>(null); loading = signal(true); q = '';
  constructor() { this.load(1); }
  load(p: number) { this.loading.set(true); this.api.get<Paged<Cust>>('/admin/customers', { q: this.q, page: p, pageSize: 15 }).subscribe({ next: d => { this.d.set(d); this.loading.set(false); }, error: () => this.loading.set(false) }); }
  toggle(c: Cust) { this.api.put(`/admin/customers/${c.customer_id}/status`, { is_active: !c.is_active }).subscribe({ next: () => { c.is_active = !c.is_active; this.toast.show('Account status updated'); }, error: e => this.toast.error(errMsg(e)) }); }
}
