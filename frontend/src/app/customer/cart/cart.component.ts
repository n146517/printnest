import { WaitComponent } from '../../shared/wait.component';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CartService } from '../../core/services/cart.service';
import { ToastService } from '../../core/services/toast.service';
import { Router } from '@angular/router';
import { Api, errMsg } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { LoginPromptService } from '../../core/services/login-prompt.service';
import { Cart } from '../../core/models/models';
import { InrPipe } from '../../shared/inr.pipe';
import { img, shown, unit1 } from '../../shared/util';

@Component({
  selector: 'app-cart',
  imports: [WaitComponent, RouterLink, FormsModule, InrPipe],
  template: `
  <div class="container section"><div class="page-title"><h1>Shopping Cart</h1></div>
  @if (loading()) { <app-wait /> }
  @else if (!c()?.items?.length) { <div class="card empty"><h3>Your cart is empty</h3><p>Browse our products and customize your first print job.</p><a routerLink="/products" class="btn">Start shopping</a></div> }
  @else {
    <div class="layout">
      <div class="stack">
        @for (i of c()!.items; track i.cart_item_id) {
          <div class="card item">
            <a [routerLink]="['/products', i.slug]"><img [src]="img(i.image_url)" [alt]="i.product_name"></a>
            <div class="det">
              <h3><a [routerLink]="['/products', i.slug]">{{ i.product_name }}</a></h3>
              @if (i.error) { <div class="alert error">{{ i.error }}</div> }
              <ul class="opts">@for (z of shown(i.customizations); track $index) { <li><span class="muted">{{ z.option_name }}:</span> {{ z.value_label }}</li> }</ul>
              <div class="row between">
                <div class="qty">@if (!i.is_matrix) { <button class="btn ghost sm" (click)="change(i.cart_item_id, i.quantity - i.quantity_step)" [disabled]="i.quantity - i.quantity_step < i.min_quantity || busy()" aria-label="Decrease">-</button>
                  }<span class="q">{{ i.quantity }} {{ i.unit_label }}</span>
                  @if (!i.is_matrix) { <button class="btn ghost sm" (click)="change(i.cart_item_id, i.quantity + i.quantity_step)" [disabled]="busy()" aria-label="Increase">+</button> }</div>
                <div class="right"><div class="small muted">{{ i.unit_price | inr }}/{{ unit1(i.unit_label) }}</div><div class="price">{{ i.line_total | inr }}</div></div>
              </div>
              <button class="link" (click)="remove(i.cart_item_id)">Remove</button>
            </div>
          </div> }
      </div>
      <aside class="card sum"><h3>Order summary</h3>
        @if (!guestMode()) { <div class="coupon">
          @if (c()!.coupon && !c()!.coupon!.error) { <div class="applied"><span>&#127991; <strong>{{ c()!.coupon!.code }}</strong> applied</span><button class="link" (click)="removeCoupon()">Remove</button></div> }
          @else { <form class="row nowrap" (ngSubmit)="apply()"><input class="form-control" name="cc" [(ngModel)]="code" placeholder="Coupon code" maxlength="30" aria-label="Coupon code"><button class="btn sm" [disabled]="!code.trim() || cbusy()">Apply</button></form> }
          @if (c()!.coupon?.error) { <div class="error-text">{{ c()!.coupon!.error }}</div> } @if (cerr()) { <div class="error-text">{{ cerr() }}</div> }
          @if (!c()!.coupon && c()!.offers.length) { <div class="offers">@for (o of c()!.offers; track o.code) { <button type="button" (click)="code = o.code; apply()" [title]="o.description || ''"><strong>{{ o.code }}</strong><span>{{ o.description }}</span></button> }</div> }
        </div> } @else { <p class="small muted" style="margin:0">&#127991; Log in at checkout to apply coupons.</p> }
        <div class="row between"><span>Subtotal (incl. GST)</span><span>{{ c()!.totals.subtotal | inr }}</span></div>
        @if (c()!.totals.discount > 0) { <div class="row between disc"><span>Coupon discount</span><span>- {{ c()!.totals.discount | inr }}</span></div> }
        <div class="row between"><span>Delivery</span><span>{{ c()!.totals.delivery_charge ? (c()!.totals.delivery_charge | inr) : 'FREE' }}</span></div>
        <div class="row between total"><span>Total payable</span><span class="price">{{ c()!.totals.total_amount | inr }}</span></div>
        <p class="small muted" style="margin:0">Inclusive of all taxes (GST {{ c()!.totals.tax_percent }}%: {{ c()!.totals.tax_amount | inr }})</p>
        @if (c()!.has_errors) { <div class="alert error">Fix or remove the highlighted items to continue.</div> }
        <button class="btn accent block" [disabled]="c()!.has_errors || busy()" (click)="checkout()">Proceed to checkout</button>
        <a routerLink="/products" class="btn ghost block" style="margin-top:.5rem">Continue shopping</a>
      </aside>
    </div> }
  </div>`,
  styles: [`.layout{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:1.25rem;align-items:start}.item{display:grid;grid-template-columns:110px minmax(0,1fr);gap:1rem}
  .item img{width:110px;height:84px;object-fit:cover;border-radius:8px}h3{margin:0 0 .3rem}.opts{list-style:none;padding:0;margin:0 0 .6rem;font-size:.88rem}
  .qty{display:flex;align-items:center;gap:.5rem}.q{min-width:80px;text-align:center;font-weight:600}.link{background:none;border:0;color:var(--danger);cursor:pointer;padding:.4rem 0;font:inherit;font-size:.88rem}
  .sum{position:sticky;top:90px;display:grid;gap:.5rem}.nowrap{flex-wrap:nowrap}.coupon{background:#faf5ff;border:1px dashed #d8b4fe;border-radius:12px;padding:.6rem}.applied{display:flex;justify-content:space-between;align-items:center}.link{background:none;border:0;color:var(--danger);cursor:pointer;font:inherit;font-size:.88rem}.offers{display:grid;gap:.35rem;margin-top:.5rem}.offers button{display:flex;flex-direction:column;text-align:left;background:#fff;border:1px solid #e9d5ff;border-radius:10px;padding:.4rem .6rem;cursor:pointer;font:inherit;font-size:.78rem}.offers strong{color:var(--primary)}.disc{color:#15803d;font-weight:600}.total{border-top:1px solid var(--border);padding-top:.6rem;font-weight:700;font-size:1.1rem}.disabled{pointer-events:none;opacity:.5}
  @media (max-width: 860px){.layout{grid-template-columns:minmax(0,1fr)}.sum{position:static}}@media (max-width:480px){.item{grid-template-columns:minmax(0,1fr)}.item img{width:100%;height:auto;aspect-ratio:4/3}}`]
})
export class CartComponent {
  private cart = inject(CartService); private api = inject(Api); private toast = inject(ToastService); private auth = inject(AuthService); private prompt = inject(LoginPromptService); private router = inject(Router);
  img = img; shown = shown; unit1 = unit1; c = signal<Cart | null>(null); loading = signal(true); busy = signal(false);
  guestMode = () => !this.auth.isCustomer();
  constructor() { this.load(); }
  private load() {
    if (this.guestMode()) {
      const items = this.cart.guest.items().map(i => ({ product_id: i.product_id, quantity: i.quantity, selections: i.selections }));
      if (!items.length) { this.c.set(null); this.loading.set(false); return; }
      this.api.post<Cart>('/catalog/cart-quote', { items }).subscribe({ next: c => this.set(c), error: () => this.loading.set(false) });
    } else this.api.get<Cart>('/cart').subscribe({ next: c => this.set(c), error: () => this.loading.set(false) });
  }
  code = ''; cbusy = signal(false); cerr = signal('');
  apply() { this.cbusy.set(true); this.cerr.set(''); this.api.post<Cart>('/cart/coupon', { code: this.code }).subscribe({ next: c => { this.set(c); this.cbusy.set(false); this.code = ''; this.toast.show('Coupon applied'); }, error: e => { this.cbusy.set(false); this.cerr.set(errMsg(e)); } }); }
  removeCoupon() { this.api.delete<Cart>('/cart/coupon').subscribe(c => this.set(c)); }
  private set(c: Cart) { this.c.set(c); if (!this.guestMode()) this.cart.cart.set(c); this.loading.set(false); this.busy.set(false); }
  change(id: number, qty: number) {
    if (this.guestMode()) { this.cart.guest.updateAt(id - 1, qty); this.load(); return; }
    this.busy.set(true);
    this.cart.update(id, qty).subscribe({ next: c => this.set(c), error: e => { this.busy.set(false); this.toast.error(errMsg(e)); } });
  }
  remove(id: number) {
    if (this.guestMode()) { this.cart.guest.removeAt(id - 1); this.toast.show('Item removed'); this.load(); return; }
    this.cart.remove(id).subscribe({ next: c => { this.set(c); this.toast.show('Item removed'); }, error: e => this.toast.error(errMsg(e)) });
  }
  /** Guests log in here (popup); their cart is then moved into the account and checkout opens. */
  async checkout() {
    if (this.guestMode() && !(await this.prompt.request('Login to place your order', 'Verify your mobile number or email with an OTP to continue to payment.'))) return;
    this.busy.set(true);
    await this.cart.refresh();
    this.busy.set(false); this.router.navigate(['/checkout']);
  }
}