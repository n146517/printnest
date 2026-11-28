import { WaitComponent } from '../../shared/wait.component';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, errMsg } from '../../core/services/api.service';
import { CartService } from '../../core/services/cart.service';
import { SettingsService } from '../../core/services/settings.service';
import { PaymentService } from '../../core/services/payment.service';
import { Address, Cart, OrderDetail } from '../../core/models/models';
import { AddressFormComponent } from '../../shared/address-form.component';
import { InrPipe } from '../../shared/inr.pipe';
import { addressError, emptyAddress, shown } from '../../shared/util';

@Component({
  selector: 'app-checkout',
  imports: [WaitComponent, FormsModule, RouterLink, AddressFormComponent, InrPipe],
  template: `
  <div class="container section"><div class="page-title"><h1>Checkout</h1></div>
  @if (loading()) { <app-wait /> }
  @else if (!cart()?.items?.length) { <div class="card empty"><h3>Your cart is empty</h3><a routerLink="/products" class="btn">Browse products</a></div> }
  @else {
  <div class="layout">
    <div class="stack">
      <section class="card"><h3>1. Delivery address</h3>
        @if (saved().length) { <div class="addrs">@for (a of saved(); track a.address_id) {
          <label class="addr" [class.on]="chosen() === a.address_id"><input type="radio" name="addr" [checked]="chosen() === a.address_id" (change)="chosen.set(a.address_id!)">
            <strong>{{ a.label }}</strong> - {{ a.full_name }}<br><span class="small muted">{{ a.line1 }}{{ a.line2 ? ', ' + a.line2 : '' }}, {{ a.city }}, {{ a.state }} {{ a.pincode }} | {{ a.mobile }}</span></label> }
          <label class="addr" [class.on]="chosen() === 0"><input type="radio" name="addr" [checked]="chosen() === 0" (change)="chosen.set(0)"><strong>Use a new address</strong></label></div> }
        @if (chosen() === 0) { <app-address-form [a]="newAddr" [showErrors]="submitted()" /> <label class="chk"><input type="checkbox" [(ngModel)]="saveAddr"> Save this address to my account</label> }
      </section>
      <section class="card"><h3>2. Billing address</h3>
        <label class="chk"><input type="checkbox" [(ngModel)]="sameBilling"> Billing address is the same as delivery address</label>
        @if (!sameBilling) { <app-address-form [a]="billing" [showErrors]="submitted()" /> }
      </section>
      <section class="card"><h3>3. Payment</h3>
        <div class="chips">@for (m of methods(); track m.v) { <label class="chip" [class.on]="method === m.v"><input type="radio" name="pm" [value]="m.v" [(ngModel)]="method"><span>{{ m.l }}</span><small>{{ m.d }}</small></label> }</div>
        @if (method === 'Online') { <p class="small muted">You will pay securely on Razorpay right after placing the order. Your order is confirmed as soon as the payment succeeds.</p> }
        @if (method === 'UPI') { <p class="small muted">Pay to UPI ID <strong>{{ settings.get('upi_id') }}</strong> after placing the order. Our team confirms the payment manually.</p> }
        @if (method === 'Bank Transfer') { <p class="small muted">Bank details are shared by email after you place the order.</p> }
        <div class="field" style="margin-top:.75rem"><label for="note">Order note (optional)</label><textarea id="note" class="form-control" [(ngModel)]="note" maxlength="1000"></textarea></div>
      </section>
    </div>
    <aside class="card sum"><h3>Order summary</h3>
      @for (i of cart()!.items; track i.cart_item_id) { <div class="li"><div><strong>{{ i.product_name }}</strong> <span class="muted">x {{ i.quantity }}</span>
        <div class="small muted">@for (z of shown(i.customizations); track $index) { <span>{{ z.value_label }}{{ $last ? '' : ' | ' }}</span> }</div></div><span>{{ i.line_total | inr }}</span></div> }
      <hr><div class="row between"><span>Subtotal (incl. GST)</span><span>{{ cart()!.totals.subtotal | inr }}</span></div>
      @if (cart()!.totals.discount > 0) { <div class="row between" style="color:#15803d;font-weight:600"><span>Coupon {{ cart()!.coupon?.code }}</span><span>- {{ cart()!.totals.discount | inr }}</span></div> }
      <div class="row between"><span>Delivery</span><span>{{ cart()!.totals.delivery_charge ? (cart()!.totals.delivery_charge | inr) : 'FREE' }}</span></div>
      <div class="row between total"><span>Total payable</span><span class="price">{{ cart()!.totals.total_amount | inr }}</span></div>
      <p class="small muted" style="margin:0">Inclusive of all taxes (GST {{ cart()!.totals.tax_percent }}%: {{ cart()!.totals.tax_amount | inr }})</p>
      @if (error()) { <div class="alert error">{{ error() }}</div> }
      <button class="btn accent block" (click)="place()" [disabled]="busy() || cart()!.has_errors">{{ busy() ? (method === 'Online' ? 'Processing payment...' : 'Placing order...') : (method === 'Online' ? 'Place order & pay ' + (cart()!.totals.total_amount | inr) : 'Place order') }}</button>
      <a routerLink="/cart" class="btn ghost block">Back to cart</a>
    </aside>
  </div> }
  </div>`,
  styles: [`.layout{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:1.25rem;align-items:start}h3{margin-bottom:.75rem}
  .addrs{display:grid;gap:.5rem;margin-bottom:.75rem}.addr{display:block;border:1.5px solid var(--border);border-radius:10px;padding:.7rem .8rem;cursor:pointer;font-weight:400;margin:0}.addr.on{border-color:var(--primary);background:var(--primary-soft)}.addr input{margin-right:.4rem}
  .chk{display:flex;gap:.5rem;align-items:center;font-weight:500;margin:.5rem 0}.chk input{width:18px;height:18px}
  .chips{display:flex;gap:.5rem;flex-wrap:wrap}.chip{display:flex;flex-direction:column;border:1.5px solid var(--border);border-radius:10px;padding:.5rem .9rem;cursor:pointer;margin:0;min-height:44px;position:relative}.chip.on{border-color:var(--primary);background:var(--primary-soft)}.chip input{position:absolute;opacity:0}.chip small{font-weight:400;color:var(--muted)}
  .sum{position:sticky;top:90px;display:grid;gap:.5rem}.li{display:flex;justify-content:space-between;gap:.5rem;font-size:.92rem}hr{border:0;border-top:1px solid var(--border);width:100%}.total{font-weight:700;font-size:1.1rem}
  @media (max-width: 900px){.layout{grid-template-columns:minmax(0,1fr)}.sum{position:static}}`]
})
export class CheckoutComponent {
  private api = inject(Api); private router = inject(Router); private cartSvc = inject(CartService); settings = inject(SettingsService); private pay = inject(PaymentService); submitted = signal(false);
  cart = signal<Cart | null>(null); saved = signal<Address[]>([]); loading = signal(true); busy = signal(false); error = signal('');
  chosen = signal<number>(0); newAddr: Address = emptyAddress(); billing: Address = emptyAddress();
  shown = shown; sameBilling = true; saveAddr = true; method = 'COD'; note = '';
  private base = [{ v: 'COD', l: 'Cash on Delivery', d: 'Pay when you receive' }, { v: 'UPI', l: 'UPI (manual)', d: 'Pay to our UPI ID' }, { v: 'Bank Transfer', l: 'Bank Transfer', d: 'NEFT / IMPS' }];
  methods = () => this.pay.enabled() ? [{ v: 'Online', l: 'Pay Online', d: 'UPI, cards, netbanking, wallets' }, ...this.base] : this.base;
  constructor() {
    this.pay.config().subscribe(on => { if (on) this.method = 'Online'; });
    this.api.get<Cart>('/cart').subscribe(c => { this.cart.set(c); this.cartSvc.cart.set(c);
      this.api.get<Address[]>('/account/addresses').subscribe(a => {
        this.saved.set(a); const d = a.find(x => x.is_default) ?? a[0]; this.chosen.set(d?.address_id ?? 0);
        this.api.get<{ full_name: string | null; mobile: string | null }>('/account/profile').subscribe(p => { this.newAddr.full_name = p.full_name ?? ''; this.newAddr.mobile = p.mobile ?? ''; });
        this.loading.set(false);
      });
    });
  }
  place() {
    this.error.set(''); this.submitted.set(true);
    const ship: Address = this.chosen() ? this.saved().find(a => a.address_id === this.chosen())! : this.newAddr;
    const e1 = addressError(ship); if (e1) { this.error.set('Delivery address: ' + e1); return; }
    if (!this.sameBilling) { const e2 = addressError(this.billing); if (e2) { this.error.set('Billing address: ' + e2); return; } }
    this.busy.set(true);
    const payload = { shipping_address: strip(ship), billing_address: this.sameBilling ? undefined : strip(this.billing), payment_method: this.method, customer_note: this.note };
    const done = () => this.api.post<OrderDetail>('/orders', payload).subscribe({
      next: o => {
        this.cartSvc.refresh();
        if (o.payment_method !== 'Online') { this.router.navigate(['/orders', o.order_id], { queryParams: { placed: 1 } }); return; }
        this.pay.pay(o.order_id).then(
          r => this.router.navigate(['/orders', o.order_id], { queryParams: r.status === 'paid' ? { placed: 1, paid: 1 } : { placed: 1, payfail: r.message } }),
          e => this.router.navigate(['/orders', o.order_id], { queryParams: { placed: 1, payfail: errMsg(e) } }));
      },
      error: e => { this.busy.set(false); this.error.set(errMsg(e)); }
    });
    if (!this.chosen() && this.saveAddr) this.api.post('/account/addresses', this.newAddr).subscribe({ next: () => done(), error: () => done() }); else done();
  }
}
function strip(a: Address): Address { return { label: a.label, full_name: a.full_name, mobile: a.mobile, line1: a.line1, line2: a.line2 || null, city: a.city, state: a.state, pincode: a.pincode }; }
