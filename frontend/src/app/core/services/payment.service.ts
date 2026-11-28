import { Injectable, inject, signal } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, map, shareReplay } from 'rxjs/operators';
import { Api } from './api.service';
import { OrderDetail } from '../models/models';

interface GatewayOrder { key_id: string; gateway_order_id: string; amount: number; currency: string; order_id: number; order_number: string; name: string | null; email: string | null; mobile: string | null; }
declare global { interface Window { Razorpay?: new (o: unknown) => { open(): void; on(e: string, f: (r: unknown) => void): void }; } }

export type PayResult = { status: 'paid'; order: OrderDetail } | { status: 'failed' | 'cancelled'; message: string };

/** Razorpay Checkout. The server creates the gateway order and verifies the signature; the browser never sees the secret. */
@Injectable({ providedIn: 'root' })
export class PaymentService {
  private api = inject(Api);
  readonly enabled = signal(false);
  private cfg$ = this.api.get<{ enabled: boolean; key_id: string | null }>('/payments/config').pipe(catchError(() => of({ enabled: false, key_id: null })), shareReplay(1));
  constructor() { this.cfg$.subscribe(c => this.enabled.set(c.enabled)); }

  private loadScript(): Promise<void> {
    if (window.Razorpay) return Promise.resolve();
    return new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js';
      s.onload = () => res(); s.onerror = () => rej(new Error('Could not load the payment window. Check your internet connection.'));
      document.body.appendChild(s);
    });
  }

  /** Opens the payment window for an unpaid Online order. Resolves when the customer pays, fails or closes the window. */
  pay(orderId: number): Promise<PayResult> {
    return new Promise((resolve, reject) => {
      this.api.post<GatewayOrder>('/payments/razorpay/order', { order_id: orderId }).subscribe({
        error: e => reject(e),
        next: async g => {
          try { await this.loadScript(); } catch (e) { reject(e); return; }
          let settled = false;
          const rzp = new window.Razorpay!({
            key: g.key_id, order_id: g.gateway_order_id, amount: g.amount, currency: g.currency,
            name: 'Printnest.in', description: 'Order ' + g.order_number, image: location.origin + '/assets/img/logo.svg',
            prefill: { name: g.name ?? '', email: g.email ?? '', contact: g.mobile ?? '' },
            theme: { color: '#5b21b6' },
            handler: (r: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
              settled = true;
              this.api.post<OrderDetail>('/payments/razorpay/verify', r).subscribe({
                next: o => resolve({ status: 'paid', order: o }),
                error: e => reject(e)
              });
            },
            modal: { ondismiss: () => { if (!settled) resolve({ status: 'cancelled', message: 'Payment was cancelled. You can pay again from your order page.' }); } }
          });
          rzp.on('payment.failed', (r: unknown) => {
            const d = (r as { error?: { description?: string } }).error?.description;
            this.api.post('/payments/razorpay/failed', { razorpay_order_id: g.gateway_order_id }).subscribe({ error: () => {} });
            settled = true; resolve({ status: 'failed', message: (d || 'Payment failed') + '. No money was taken; please try again.' });
          });
          rzp.open();
        }
      });
    });
  }
  config(): Observable<boolean> { return this.cfg$.pipe(map(c => c.enabled)); }
}