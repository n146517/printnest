import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, errMsg } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';

interface Cp { coupon_id?: number; code: string; description: string; discount_type: 'percent' | 'flat'; discount_value: number; min_order: number; max_discount: number | null; first_order_only: boolean; starts_at: string | null; ends_at: string | null; usage_limit: number | null; used_count?: number; is_active: boolean; }

@Component({
  selector: 'app-admin-coupons',
  imports: [FormsModule, DatePipe],
  template: `<div class="row between"><h1>Offers &amp; Coupons</h1>@if (!form()) { <button class="btn" (click)="edit(null)">+ Add coupon</button> }</div>
  <p class="muted small">Customers see active coupons in their cart and can apply them. Changes apply instantly. Product prices, MRP and quantity discounts are edited in <strong>Products</strong> and <strong>Pricing</strong>.</p>
  @if (form(); as c) { <form class="card narrow" (ngSubmit)="save()" #f="ngForm"><h3>{{ c.coupon_id ? 'Edit coupon' : 'New coupon' }}</h3>
    @if (err()) { <div class="alert error">{{ err() }}</div> }
    <div class="grid cols-2"><div class="field"><label>Code *</label><input class="form-control" name="c" [(ngModel)]="c.code" required maxlength="30" style="text-transform:uppercase"></div>
      <div class="field"><label>Description (shown to customers)</label><input class="form-control" name="d" [(ngModel)]="c.description" maxlength="200"></div>
      <div class="field"><label>Type</label><select class="form-control" name="t" [(ngModel)]="c.discount_type"><option value="percent">Percent (%)</option><option value="flat">Flat amount (&#8377;)</option></select></div>
      <div class="field"><label>Value *</label><input class="form-control" type="number" min="1" step="0.01" name="v" [(ngModel)]="c.discount_value" required></div>
      <div class="field"><label>Minimum order (&#8377;)</label><input class="form-control" type="number" min="0" name="m" [(ngModel)]="c.min_order"></div>
      <div class="field"><label>Max discount (&#8377;, optional)</label><input class="form-control" type="number" min="0" name="x" [(ngModel)]="c.max_discount"></div>
      <div class="field"><label>Starts</label><input class="form-control" type="datetime-local" name="s" [(ngModel)]="c.starts_at"></div>
      <div class="field"><label>Ends</label><input class="form-control" type="datetime-local" name="e" [(ngModel)]="c.ends_at"></div>
      <div class="field"><label>Usage limit (optional)</label><input class="form-control" type="number" min="1" name="u" [(ngModel)]="c.usage_limit"></div></div>
    <label class="chk"><input type="checkbox" name="fo" [(ngModel)]="c.first_order_only"> First order only</label><label class="chk"><input type="checkbox" name="ac" [(ngModel)]="c.is_active"> Active</label>
    <div class="row"><button class="btn" [disabled]="f.invalid || busy()">Save</button><button type="button" class="btn ghost" (click)="form.set(null)">Cancel</button></div></form> }
  <div class="card" style="margin-top:1rem"><div class="table-wrap"><table><thead><tr><th>Code</th><th>Offer</th><th>Min order</th><th>Used</th><th>Valid till</th><th>Status</th><th></th></tr></thead><tbody>
    @for (c of list(); track c.coupon_id) { <tr><td><strong>{{ c.code }}</strong>@if (c.first_order_only) { <div class="small muted">First order</div> }</td><td>{{ c.discount_type === 'percent' ? c.discount_value + '%' : '&#8377;' + c.discount_value }} off<div class="small muted">{{ c.description }}</div></td>
      <td>&#8377;{{ c.min_order }}</td><td>{{ c.used_count }}{{ c.usage_limit ? ' / ' + c.usage_limit : '' }}</td><td>{{ c.ends_at ? (c.ends_at | date:'dd MMM yyyy') : 'No expiry' }}</td>
      <td><span class="badge" [class]="c.is_active ? 'on' : 'off'">{{ c.is_active ? 'Active' : 'Off' }}</span></td><td class="num"><button class="btn ghost sm" (click)="edit(c)">Edit</button> <button class="btn danger sm" (click)="remove(c)">Delete</button></td></tr> }</tbody></table></div></div>`,
  styles: [`.narrow{max-width:760px;margin-top:1rem}.chk{display:flex;gap:.5rem;align-items:center;font-weight:500;margin:.25rem 0 .6rem}.chk input{width:18px;height:18px}`]
})
export class AdminCouponsComponent {
  private api = inject(Api); private toast = inject(ToastService);
  list = signal<Cp[]>([]); form = signal<Cp | null>(null); busy = signal(false); err = signal('');
  constructor() { this.api.get<Cp[]>('/admin/coupons').subscribe(l => this.list.set(l)); }
  edit(c: Cp | null) { this.err.set(''); this.form.set(c ? { ...c, starts_at: this.dt(c.starts_at), ends_at: this.dt(c.ends_at) } : { code: '', description: '', discount_type: 'percent', discount_value: 10, min_order: 0, max_discount: null, first_order_only: false, starts_at: null, ends_at: null, usage_limit: null, is_active: true }); }
  private dt(s: string | null) { return s ? s.slice(0, 16) : null; }
  save() {
    const c = this.form()!; this.busy.set(true); this.err.set('');
    const body = { ...c, starts_at: c.starts_at || null, ends_at: c.ends_at || null, max_discount: c.max_discount || null, usage_limit: c.usage_limit || null };
    const req = c.coupon_id ? this.api.put<Cp[]>('/admin/coupons/' + c.coupon_id, body) : this.api.post<Cp[]>('/admin/coupons', body);
    req.subscribe({ next: l => { this.list.set(l); this.form.set(null); this.busy.set(false); this.toast.show('Coupon saved'); }, error: e => { this.busy.set(false); this.err.set(errMsg(e)); } });
  }
  remove(c: Cp) { if (confirm(`Delete coupon ${c.code}?`)) this.api.delete<Cp[]>('/admin/coupons/' + c.coupon_id).subscribe({ next: l => { this.list.set(l); this.toast.show('Coupon deleted'); }, error: e => this.toast.error(errMsg(e)) }); }
}
