import { Injectable, computed, inject, signal } from '@angular/core';
import { Api } from './api.service';
import { AuthService } from './auth.service';
import { GuestCartService } from './guest-cart.service';
import { Cart, Selection } from '../models/models';

@Injectable({ providedIn: 'root' })
export class CartService {
  private api = inject(Api);
  private auth = inject(AuthService);
  readonly guest = inject(GuestCartService);
  readonly cart = signal<Cart | null>(null);
  readonly count = computed(() => this.auth.isCustomer() ? (this.cart()?.item_count ?? 0) : this.guest.count());

  /** Loads the account cart. Items added as a guest are moved into the account first. */
  async refresh() {
    if (!this.auth.isCustomer()) { this.cart.set(null); return; }
    if (this.guest.count()) await this.guest.syncToAccount().catch(() => 0);
    this.api.get<Cart>('/cart').subscribe({ next: c => this.cart.set(c), error: () => this.cart.set(null) });
  }
  add(product_id: number, quantity: number, selections: Selection[]) {
    return this.api.post<Cart>('/cart/items', { product_id, quantity, selections });
  }
  update(id: number, quantity: number) { return this.api.put<Cart>('/cart/items/' + id, { quantity }); }
  remove(id: number) { return this.api.delete<Cart>('/cart/items/' + id); }
}
