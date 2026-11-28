import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api, errMsg } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { ORDER_STATUSES, OrderDetail, PAYMENT_STATUSES } from '../../core/models/models';
import { InrPipe } from '../../shared/inr.pipe';
import { statusClass } from '../../shared/util';

@Component({
  selector: 'app-admin-order-detail',
  imports: [FormsModule, RouterLink, DatePipe, InrPipe],
  template: `@if (!o()) { <div class="spinner"></div> } @else {
  <p class="small"><a routerLink="/admin/orders">&larr; Orders</a></p>
  <div class="row between"><h1>Order {{ o()!.order_number }}</h1><span class="badge" [class]="cls(o()!.status)">{{ o()!.status }}</span></div>
  <p class="muted small">Placed {{ o()!.created_at | date:'dd MMM yyyy, h:mm a' }}</p>
  <div class="grid cols-2">
    <section class="card"><h3>Update order status</h3>
      <div class="field"><select class="form-control" [(ngModel)]="newStatus" aria-label="New status">@for (s of statuses; track s) { <option [value]="s">{{ s }}</option> }</select></div>
      <div class="field"><input class="form-control" [(ngModel)]="statusNote" placeholder="Note for the customer timeline (optional)" maxlength="500"></div>
      <button class="btn" (click)="setStatus()" [disabled]="busy() || newStatus === o()!.status">Update status</button></section>
    <section class="card"><h3>Payment: <span class="badge" [class]="o()!.payment_status">{{ o()!.payment_status }}</span> <span class="small muted">{{ o()!.payment_method }}</span></h3>
      <div class="field"><select class="form-control" [(ngModel)]="newPay" aria-label="Payment status">@for (s of pays; track s) { <option [value]="s">{{ s }}</option> }</select></div>
      <div class="field"><input class="form-control" [(ngModel)]="payRef" placeholder="Payment reference / UTR (optional)" maxlength="80"></div>
      <button class="btn" (click)="setPay()" [disabled]="busy()">Update payment</button></section>
  </div>
  <div class="grid cols-2" style="margin-top:1rem">
    <section class="card"><h3>Customer</h3><dl class="kv"><dt>Name</dt><dd><a [routerLink]="['/admin/customers', o()!.customer_id]">{{ o()!.customer_name }}</a></dd><dt>Mobile</dt><dd>{{ o()!.customer_mobile || '-' }}</dd><dt>Email</dt><dd>{{ o()!.customer_email || '-' }}</dd></dl>
      @if (o()!.customer_note) { <p class="small"><strong>Customer note:</strong> {{ o()!.customer_note }}</p> }</section>
    <section class="card"><h3>Delivery address</h3><p class="small">{{ o()!.shipping_address.full_name }}, {{ o()!.shipping_address.mobile }}<br>{{ o()!.shipping_address.line1 }}{{ o()!.shipping_address.line2 ? ', ' + o()!.shipping_address.line2 : '' }}<br>{{ o()!.shipping_address.city }}, {{ o()!.shipping_address.state }} - {{ o()!.shipping_address.pincode }}</p>
      <p class="small muted">Billing: {{ o()!.billing_address.full_name }}, {{ o()!.billing_address.line1 }}, {{ o()!.billing_address.city }} {{ o()!.billing_address.pincode }}</p></section>
  </div>
  <section class="card" style="margin-top:1rem"><h3>Items &amp; customization</h3>
    @for (i of o()!.items; track i.order_item_id) { <div class="it"><div><strong>{{ i.product_name }}</strong> x {{ i.quantity }}
      <ul class="opts">@for (z of i.customizations; track $index) { <li><span class="muted">{{ z.option_name }}:</span> {{ z.value_label }}@if (z.file_id) { <button class="link" (click)="download(z.file_id!, z.value_label || 'artwork')">Download</button> }</li> }</ul></div>
      <div class="right"><div class="small muted">{{ i.unit_price | inr }} each</div><strong>{{ i.line_total | inr }}</strong></div></div> }
    <div class="tot"><div class="row between"><span>Subtotal (incl. GST)</span><span>{{ o()!.subtotal | inr }}</span></div>@if (o()!.discount_amount > 0) { <div class="row between"><span>Coupon {{ o()!.coupon_code }}</span><span>- {{ o()!.discount_amount | inr }}</span></div> }
      <div class="row between"><span>Delivery</span><span>{{ o()!.delivery_charge | inr }}</span></div><div class="row between"><strong>Total</strong><span class="price">{{ o()!.total_amount | inr }}</span></div><div class="small muted">Includes GST ({{ o()!.tax_percent }}%): {{ o()!.tax_amount | inr }}</div></div></section>
  @if (o()!.files?.length) { <section class="card" style="margin-top:1rem"><h3>Uploaded artwork</h3>@for (f of o()!.files; track f.file_id) { <div class="row between f"><span>{{ f.original_name }} <span class="small muted">({{ (f.size_bytes / 1024 / 1024).toFixed(2) }} MB)</span></span><button class="btn ghost sm" (click)="download(f.file_id, f.original_name)">Download</button></div> }</section> }
  <div class="grid cols-2" style="margin-top:1rem">
    <section class="card"><h3>Internal notes</h3><pre class="notes">{{ o()!.admin_notes || 'No notes yet.' }}</pre>
      <textarea class="form-control" [(ngModel)]="note" maxlength="1000" placeholder="Add an internal note (not visible to the customer)"></textarea><button class="btn sm" style="margin-top:.5rem" (click)="addNote()" [disabled]="!note.trim() || busy()">Add note</button></section>
    <section class="card"><h3>Status history</h3><ul class="hist">@for (h of o()!.history; track $index) { <li><strong>{{ h.status }}</strong> <span class="small muted">{{ h.changed_at | date:'dd MMM, h:mm a' }} | {{ h.changed_by_type }}</span>@if (h.note) { <div class="small">{{ h.note }}</div> }</li> }</ul></section>
  </div> }`,
  styles: [`.it{display:flex;justify-content:space-between;gap:1rem;padding:.6rem 0;border-bottom:1px solid var(--border)}.opts{list-style:none;padding:0;margin:.25rem 0 0;font-size:.86rem}.tot{display:grid;gap:.3rem;max-width:340px;margin-left:auto;padding-top:.6rem}
  .notes{white-space:pre-wrap;font:inherit;font-size:.9rem;background:#f8fafc;border-radius:8px;padding:.6rem;margin:0 0 .6rem}.hist{list-style:none;padding:0;margin:0;display:grid;gap:.5rem}.link{background:none;border:0;color:var(--primary);cursor:pointer;font:inherit;margin-left:.5rem}.f{padding:.3rem 0}`]
})
export class AdminOrderDetailComponent {
  private api = inject(Api); private route = inject(ActivatedRoute); private toast = inject(ToastService);
  o = signal<OrderDetail | null>(null); busy = signal(false); statuses = ORDER_STATUSES; pays = PAYMENT_STATUSES; cls = statusClass;
  newStatus = ''; statusNote = ''; newPay = ''; payRef = ''; note = '';
  private id = this.route.snapshot.paramMap.get('id');
  constructor() { this.api.get<OrderDetail>('/admin/orders/' + this.id).subscribe(o => this.set(o)); }
  private set(o: OrderDetail) { const keep = this.o(); this.o.set({ ...(keep ?? {} as OrderDetail), ...o, files: o.files ?? keep?.files }); this.newStatus = o.status; this.newPay = o.payment_status; this.busy.set(false); }
  private run(req: import('rxjs').Observable<OrderDetail>, ok: string) { this.busy.set(true); req.subscribe({ next: o => { this.set(o); this.toast.show(ok); }, error: e => { this.busy.set(false); this.toast.error(errMsg(e)); } }); }
  setStatus() { this.run(this.api.put<OrderDetail>(`/admin/orders/${this.id}/status`, { status: this.newStatus, note: this.statusNote }), 'Order status updated'); this.statusNote = ''; }
  setPay() { this.run(this.api.put<OrderDetail>(`/admin/orders/${this.id}/payment`, { payment_status: this.newPay, reference: this.payRef }), 'Payment updated'); this.payRef = ''; }
  addNote() { this.run(this.api.post<OrderDetail>(`/admin/orders/${this.id}/notes`, { note: this.note }), 'Note added'); this.note = ''; }
  download(id: number, name: string) { this.api.openFile(id, name); }
}
