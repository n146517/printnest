import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, errMsg } from '../../core/services/api.service';
import { SettingsService } from '../../core/services/settings.service';
import { ToastService } from '../../core/services/toast.service';
import { Paged, ProductCard } from '../../core/models/models';
import { PagerComponent } from '../../shared/pager.component';

@Component({
  selector: 'app-admin-pricing',
  imports: [FormsModule, RouterLink, PagerComponent],
  template: `<h1>Pricing</h1>
  <form class="card" (ngSubmit)="saveSettings()" #f="ngForm"><h3>Taxes &amp; delivery charges</h3>
    <div class="grid cols-3">
      <div class="field"><label>GST / tax (%)</label><input class="form-control" type="number" step="0.01" min="0" max="100" name="t" [(ngModel)]="s.tax_percent" required></div>
      <div class="field"><label>Delivery charge (&#8377;)</label><input class="form-control" type="number" step="1" min="0" name="d" [(ngModel)]="s.delivery_charge" required></div>
      <div class="field"><label>Free delivery above (&#8377;)</label><input class="form-control" type="number" step="1" min="0" name="fd" [(ngModel)]="s.free_delivery_threshold" required></div></div>
    <p class="small muted">Applied to carts and new orders immediately. Existing orders keep the amounts they were placed with.</p>
    <button class="btn" [disabled]="f.invalid">Save</button></form>
  <div class="card" style="margin-top:1rem"><h3>Product base prices</h3>
    <p class="small muted">Edit the per-piece price and MRP (struck-through price) here. Changes show on the website immediately. Quantity-based pricing, customization charges and additional printing charges are managed in each product (Edit &rarr; Pricing &amp; Customization options).</p>
    @if (d()) { <div class="table-wrap"><table><thead><tr><th>Product</th><th>Category</th><th class="num">Min qty</th><th>Price / piece (&#8377;)</th><th>MRP / piece (&#8377;)</th><th></th></tr></thead><tbody>
      @for (p of d()!.items; track p.product_id) { <tr><td>{{ p.name }}</td><td>{{ p.category_name }}</td><td class="num">{{ p.min_quantity }}</td>
        <td><input class="form-control price-in" type="number" step="0.01" min="0" [(ngModel)]="p.base_price" [name]="'p' + p.product_id"></td>
        <td><input class="form-control price-in" type="number" step="0.01" min="0" [(ngModel)]="p.compare_price" [name]="'m' + p.product_id"></td>
        <td class="num"><button class="btn sm" (click)="savePrice(p)">Save</button> <a class="btn ghost sm" [routerLink]="['/admin/products', p.product_id]">Tiers &amp; options</a></td></tr> }</tbody></table></div>
      <app-pager [page]="d()!.page" [size]="d()!.page_size" [total]="d()!.total_count" (go)="load($event)" /> }</div>`,
  styles: [`.price-in{max-width:140px;min-height:36px}`]
})
export class AdminPricingComponent {
  private api = inject(Api); private toast = inject(ToastService); private site = inject(SettingsService);
  s = { tax_percent: '', delivery_charge: '', free_delivery_threshold: '' }; d = signal<Paged<ProductCard> | null>(null);
  constructor() {
    this.api.get<Record<string, string>>('/catalog/settings').subscribe(s => this.s = { tax_percent: s['tax_percent'] ?? '', delivery_charge: s['delivery_charge'] ?? '', free_delivery_threshold: s['free_delivery_threshold'] ?? '' });
    this.load(1);
  }
  load(p: number) { this.api.get<Paged<ProductCard>>('/admin/products', { page: p, pageSize: 20 }).subscribe(d => this.d.set(d)); }
  saveSettings() {
    const body = { settings: { tax_percent: String(this.s.tax_percent), delivery_charge: String(this.s.delivery_charge), free_delivery_threshold: String(this.s.free_delivery_threshold) } };
    this.api.put('/admin/settings', body).subscribe({ next: () => { this.toast.show('Pricing settings saved'); this.site.reload(); }, error: e => this.toast.error(errMsg(e)) });
  }
  savePrice(p: ProductCard) { this.api.patch('/admin/products/' + p.product_id, { base_price: Number(p.base_price), compare_price: p.compare_price ? Number(p.compare_price) : undefined }).subscribe({ next: () => this.toast.show('Price updated'), error: e => this.toast.error(errMsg(e)) }); }
}
