import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api, errMsg } from '../../core/services/api.service';
import { InrPipe } from '../../shared/inr.pipe';
import { isEmail, isMobile } from '../../shared/util';

interface Tracked { order_number: string; status: string; payment_status: string; payment_method: string; total_amount: number; created_at: string; city: string; state: string;
  items: { product_name: string; quantity: number }[]; history: { status: string; note: string | null; changed_at: string }[]; }

/** Track an order without logging in: order number + the mobile number or email used on the order. */
@Component({
  selector: 'app-track-order',
  imports: [FormsModule, DatePipe, InrPipe, RouterLink],
  template: `
  <section class="phead"><div class="container"><h1>Track your order</h1><p class="desc">Enter your order number and the mobile number or email you used while ordering. No login needed.</p></div></section>
  <div class="container wrap">
    <form class="card form" (ngSubmit)="find()" novalidate>
      <div class="field"><label for="no">Order number</label>
        <input id="no" class="form-control" [class.bad]="touched && noErr()" name="order" [(ngModel)]="order" (ngModelChange)="order = order.toUpperCase().replace(' ', '')" maxlength="24" placeholder="e.g. PN26112601001" autocomplete="off">
        @if (touched && noErr()) { <div class="error-text">{{ noErr() }}</div> }</div>
      <div class="field"><label for="ct">Mobile number or email used for the order</label>
        <input id="ct" class="form-control" [class.bad]="touched && ctErr()" name="contact" [(ngModel)]="contact" maxlength="200" placeholder="9876543210 or you@example.com" autocomplete="off">
        @if (touched && ctErr()) { <div class="error-text">{{ ctErr() }}</div> }</div>
      @if (error()) { <div class="alert error" role="alert">{{ error() }}</div> }
      <button class="btn block" [disabled]="busy()">{{ busy() ? 'Checking...' : 'Track order' }}</button>
      <p class="small muted center">Have an account? <a routerLink="/orders">See all your orders</a></p>
    </form>

    @if (r(); as o) {
      <section class="card res">
        <div class="row between"><div><span class="muted small">Order</span><h2>{{ o.order_number }}</h2></div><span class="badge big" [class]="cls(o.status)">{{ o.status }}</span></div>
        <p class="muted small">Placed on {{ o.created_at | date:'dd MMM yyyy, h:mm a' }} &middot; Delivering to {{ o.city }}, {{ o.state }} &middot; Payment: {{ o.payment_method }} ({{ o.payment_status }})</p>
        @if (o.status === 'Cancelled') { <div class="alert error">This order was cancelled.</div> } @else {
          <ol class="steps">@for (s of steps; track s; let i = $index) { <li [class.done]="i <= idx()" [class.cur]="i === idx()"><span class="dot">{{ i <= idx() ? '\u2713' : i + 1 }}</span><span class="lbl">{{ s }}</span></li> }</ol> }
        <h3>Updates</h3>
        <ul class="hist">@for (h of o.history; track $index) { <li><strong>{{ h.status }}</strong> <span class="muted small">{{ h.changed_at | date:'dd MMM, h:mm a' }}</span>@if (h.note) { <div class="small">{{ h.note }}</div> }</li> }</ul>
        <h3>Items</h3>
        @for (i of o.items; track $index) { <div class="it"><span>{{ i.product_name }}</span><span class="muted">x {{ i.quantity }}</span></div> }
        <div class="it tot"><strong>Total</strong><strong class="price">{{ o.total_amount | inr }}</strong></div>
      </section>
    }
  </div>`,
  styles: [`.phead{background:linear-gradient(135deg,#faf5ff 0%,#fff1f2 55%,#fff7ed 100%);border-bottom:1px solid #efeaf7;padding:1.5rem 0}.phead h1{margin:0 0 .3rem}.desc{margin:0;color:#475569}
  .wrap{padding-top:1.5rem;padding-bottom:2rem;display:grid;gap:1.25rem;justify-items:center}.form{width:100%;max-width:520px}.res{width:100%;max-width:760px}
  .bad{border-color:var(--danger)!important}.big{font-size:.95rem;padding:.3rem .9rem}h2{margin:0}h3{margin:1.2rem 0 .5rem;font-size:1rem}
  .steps{list-style:none;display:flex;padding:0;margin:1rem 0;overflow-x:auto;gap:.25rem}.steps li{flex:1;min-width:84px;text-align:center;font-size:.78rem;color:var(--muted)}
  .dot{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:50%;background:#e2e8f0;font-weight:700;margin-bottom:.25rem}.done{color:var(--text)}.done .dot{background:var(--success);color:#fff}.cur .dot{box-shadow:0 0 0 4px #bbf7d0}.lbl{display:block}
  .hist{list-style:none;padding:0;margin:0;display:grid;gap:.5rem}.it{display:flex;justify-content:space-between;gap:1rem;padding:.5rem 0;border-bottom:1px solid var(--border)}.tot{border:0;padding-top:.8rem}`]
})
export class TrackOrderComponent {
  private api = inject(Api); private route = inject(ActivatedRoute);
  order = (this.route.snapshot.queryParamMap.get('order') ?? '').toUpperCase(); contact = ''; touched = false;
  busy = signal(false); error = signal(''); r = signal<Tracked | null>(null);
  steps = ['Pending', 'Confirmed', 'Processing', 'Printing', 'Ready for Dispatch', 'Shipped', 'Delivered'];
  cls = (s: string) => s === 'Ready for Dispatch' ? 'Ready' : s;
  idx = () => this.steps.indexOf(this.r()?.status ?? '');
  noErr() { return /^[A-Z0-9-]{6,24}$/.test(this.order.trim()) ? '' : 'Enter your order number (it starts with PN).'; }
  ctErr() { const c = this.contact.trim(); if (!c) return 'Enter the mobile number or email.'; return c.includes('@') ? (isEmail(c) ? '' : 'Enter a valid email.') : (isMobile(c) ? '' : 'Enter a valid 10-digit mobile number.'); }
  find() {
    this.touched = true; this.error.set(''); this.r.set(null);
    if (this.noErr() || this.ctErr()) return;
    this.busy.set(true);
    this.api.get<Tracked>('/track', { order: this.order.trim(), contact: this.contact.trim() }).subscribe({
      next: d => { this.r.set(d); this.busy.set(false); }, error: e => { this.busy.set(false); this.error.set(errMsg(e)); }
    });
  }
}