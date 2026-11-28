import { WaitComponent } from '../../shared/wait.component';
import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api, errMsg } from '../../core/services/api.service';
import { PaymentService } from '../../core/services/payment.service';
import { OrderDetail, OrderHistory } from '../../core/models/models';
import { InrPipe } from '../../shared/inr.pipe';
import { shown, statusClass } from '../../shared/util';

@Component({
  selector: 'app-order-detail',
  imports: [WaitComponent, RouterLink, DatePipe, InrPipe],
  template: `
  <div class="container section">
  @if (!o()) { <app-wait /> } @else {
    <p class="small"><a routerLink="/orders">&larr; All orders</a></p>
    @if (paid()) { <div class="alert success"><strong>Payment successful. Thank you!</strong> Your order is confirmed.</div> }
    @else if (placed) { <div class="alert success"><strong>Thank you! Your order has been placed.</strong> {{ o()!.payment_method === 'Online' && o()!.payment_status !== 'Paid' ? 'Complete the payment to confirm it.' : 'We will confirm it shortly.' }}</div> }
    @if (payErr()) { <div class="alert error">{{ payErr() }}</div> }
    @if (canPay()) { <div class="card paybox"><div><strong>Payment pending: {{ o()!.total_amount | inr }}</strong><div class="small muted">Pay securely with UPI, card, netbanking or wallet.</div></div><button class="btn accent" (click)="payNow()" [disabled]="paying()">{{ paying() ? 'Opening...' : 'Pay now' }}</button></div> }
    <div class="row between"><h1>Order {{ o()!.order_number }}</h1><span class="badge big" [class]="cls(o()!.status)">{{ o()!.status }}</span></div>
    <p class="muted">Placed on {{ o()!.created_at | date:'dd MMM yyyy, h:mm a' }} | Payment: {{ o()!.payment_method }} ({{ o()!.payment_status }})</p>

    <section class="card"><h3>Track order</h3>
      @if (o()!.status === 'Cancelled') { <div class="alert error">This order was cancelled.</div> } @else {
      <ol class="steps">@for (s of steps; track s; let i = $index) { <li [class.done]="i <= stepIdx()" [class.cur]="i === stepIdx()"><span class="dot">{{ i <= stepIdx() ? '\u2713' : i + 1 }}</span><span class="lbl">{{ s }}</span></li> }</ol> }
      <ul class="hist">@for (h of history(); track $index) { <li><strong>{{ h.status }}</strong> <span class="muted small">{{ h.changed_at | date:'dd MMM, h:mm a' }}</span>@if (h.note) { <div class="small">{{ h.note }}</div> }</li> }</ul>
    </section>

    <div class="grid cols-2" style="margin-top:1rem">
      <section class="card"><h3>Delivery address</h3><p class="small">{{ o()!.shipping_address.full_name }}<br>{{ o()!.shipping_address.line1 }}{{ o()!.shipping_address.line2 ? ', ' + o()!.shipping_address.line2 : '' }}<br>{{ o()!.shipping_address.city }}, {{ o()!.shipping_address.state }} - {{ o()!.shipping_address.pincode }}<br>{{ o()!.shipping_address.mobile }}</p></section>
      <section class="card"><h3>Billing address</h3><p class="small">{{ o()!.billing_address.full_name }}<br>{{ o()!.billing_address.line1 }}{{ o()!.billing_address.line2 ? ', ' + o()!.billing_address.line2 : '' }}<br>{{ o()!.billing_address.city }}, {{ o()!.billing_address.state }} - {{ o()!.billing_address.pincode }}</p></section>
    </div>

    <section class="card" style="margin-top:1rem"><h3>Items</h3>
      @for (i of o()!.items; track i.order_item_id) { <div class="it"><div><strong>{{ i.product_name }}</strong> <span class="muted">x {{ i.quantity }}</span>
        <ul class="opts">@for (z of shown(i.customizations); track $index) { <li><span class="muted">{{ z.option_name }}:</span> {{ z.value_label }}</li> }</ul></div>
        <div class="right"><div class="small muted">{{ i.unit_price | inr }} each</div><strong>{{ i.line_total | inr }}</strong></div></div> }
      <hr><div class="tot"><div class="row between"><span>Subtotal (incl. GST)</span><span>{{ o()!.subtotal | inr }}</span></div>@if (o()!.discount_amount > 0) { <div class="row between" style="color:#15803d"><span>Coupon {{ o()!.coupon_code }}</span><span>- {{ o()!.discount_amount | inr }}</span></div> }
      <div class="row between"><span>Delivery</span><span>{{ o()!.delivery_charge ? (o()!.delivery_charge | inr) : 'FREE' }}</span></div><div class="row between"><strong>Total</strong><span class="price">{{ o()!.total_amount | inr }}</span></div><p class="small muted" style="margin:0">Inclusive of all taxes (GST {{ o()!.tax_percent }}%: {{ o()!.tax_amount | inr }})</p></div>
    </section>
    @if (o()!.customer_note) { <p class="small muted">Your note: {{ o()!.customer_note }}</p> }
  }</div>`,
  styles: [`.big{font-size:.95rem;padding:.3rem .9rem}h3{margin-bottom:.6rem}
  .steps{list-style:none;display:flex;padding:0;margin:0 0 1rem;overflow-x:auto;gap:.25rem}.steps li{flex:1;min-width:84px;text-align:center;position:relative;font-size:.78rem;color:var(--muted)}
  .dot{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:50%;background:#e2e8f0;font-weight:700;margin-bottom:.25rem}.done{color:var(--text)}.done .dot{background:var(--success);color:#fff}.cur .dot{box-shadow:0 0 0 4px #bbf7d0}.lbl{display:block}
  .hist{list-style:none;padding:0;margin:0;display:grid;gap:.5rem}.it{display:flex;justify-content:space-between;gap:1rem;padding:.6rem 0;border-bottom:1px solid var(--border)}.opts{list-style:none;padding:0;margin:.25rem 0 0;font-size:.86rem}
  .paybox{display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;margin-bottom:1rem;border-color:#fed7aa;background:#fff7ed}hr{border:0}.tot{display:grid;gap:.3rem;max-width:340px;margin-left:auto;padding-top:.6rem}`]
})
export class OrderDetailComponent {
  private api = inject(Api); private route = inject(ActivatedRoute);
  o = signal<OrderDetail | null>(null); history = signal<OrderHistory[]>([]); cls = statusClass; shown = shown;
  placed = !!this.route.snapshot.queryParamMap.get('placed');
  private pay = inject(PaymentService); paid = signal(!!this.route.snapshot.queryParamMap.get('paid')); payErr = signal(this.route.snapshot.queryParamMap.get('payfail') ?? ''); paying = signal(false);
  canPay() { const o = this.o(); return !!o && o.payment_method === 'Online' && o.payment_status !== 'Paid' && o.status !== 'Cancelled' && this.pay.enabled(); }
  payNow() {
    this.paying.set(true); this.payErr.set('');
    this.pay.pay(this.o()!.order_id).then(r => { this.paying.set(false); if (r.status === 'paid') { this.o.set(r.order); this.paid.set(true); this.reloadHistory(); } else this.payErr.set(r.message); },
      e => { this.paying.set(false); this.payErr.set(e instanceof Error ? e.message : errMsg(e)); });
  }
  private reloadHistory() { this.api.get<{ history: OrderHistory[] }>(`/orders/${this.o()!.order_id}/track`).subscribe(t => this.history.set(t.history)); }
  steps = ['Pending', 'Confirmed', 'Processing', 'Printing', 'Ready for Dispatch', 'Shipped', 'Delivered'];
  stepIdx() { return this.steps.indexOf(this.o()?.status ?? ''); }
  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    this.api.get<OrderDetail>('/orders/' + id).subscribe(o => this.o.set(o));
    this.api.get<{ history: OrderHistory[] }>(`/orders/${id}/track`).subscribe(t => this.history.set(t.history));
  }
}
