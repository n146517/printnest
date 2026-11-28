import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, errMsg } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { Category, Paged, ProductCard } from '../../core/models/models';
import { InrPipe } from '../../shared/inr.pipe';
import { PagerComponent } from '../../shared/pager.component';
import { img } from '../../shared/util';

@Component({
  selector: 'app-admin-products',
  imports: [FormsModule, RouterLink, InrPipe, PagerComponent],
  template: `<div class="row between"><h1>Products</h1><a routerLink="/admin/products/new" class="btn">+ Add product</a></div>
  <form class="card filt" (ngSubmit)="load(1)"><input class="form-control" name="q" [(ngModel)]="q" placeholder="Search products" aria-label="Search">
    <select class="form-control" name="c" [(ngModel)]="cat" aria-label="Category"><option [ngValue]="null">All categories</option>@for (c of cats(); track c.category_id) { <option [ngValue]="c.category_id">{{ c.name }}</option> }</select><button class="btn">Search</button></form>
  @if (loading()) { <div class="spinner"></div> } @else if (!d()?.items?.length) { <div class="card empty">No products found.</div> } @else {
  <div class="card"><div class="table-wrap"><table><thead><tr><th></th><th>Product</th><th>Category</th><th class="num">Base price</th><th class="num">Min qty</th><th>Available</th><th>Featured</th><th></th></tr></thead><tbody>
    @for (p of d()!.items; track p.product_id) { <tr><td><img [src]="img(p.image_url)" alt="" class="th"></td><td><strong>{{ p.name }}</strong></td><td>{{ p.category_name }}</td>
      <td class="num">{{ p.base_price | inr }}/{{ p.unit_label }}</td><td class="num">{{ p.min_quantity }}</td>
      <td><button class="badge" [class]="p.is_available ? 'on' : 'off'" (click)="toggle(p, 'is_available')">{{ p.is_available ? 'Yes' : 'No' }}</button></td>
      <td><button class="badge" [class]="p.is_featured ? 'on' : ''" (click)="toggle(p, 'is_featured')">{{ p.is_featured ? 'Yes' : 'No' }}</button></td>
      <td class="num"><a [routerLink]="['/admin/products', p.product_id]" class="btn ghost sm">Edit</a> <button class="btn danger sm" (click)="remove(p)">Delete</button></td></tr> }</tbody></table></div></div>
  <app-pager [page]="d()!.page" [size]="d()!.page_size" [total]="d()!.total_count" (go)="load($event)" /> }`,
  styles: [`.filt{display:grid;grid-template-columns:2fr 1fr auto;gap:.6rem;margin:1rem 0}.th{width:56px;height:42px;object-fit:cover;border-radius:6px}button.badge{border:0;cursor:pointer}@media (max-width:620px){.filt{grid-template-columns:1fr}}`]
})
export class AdminProductsComponent {
  private api = inject(Api); private toast = inject(ToastService); img = img;
  d = signal<Paged<ProductCard> | null>(null); cats = signal<Category[]>([]); loading = signal(true); q = ''; cat: number | null = null; page = 1;
  constructor() { this.api.get<Category[]>('/admin/categories').subscribe(c => this.cats.set(c)); this.load(1); }
  load(p: number) { this.page = p; this.loading.set(true); this.api.get<Paged<ProductCard>>('/admin/products', { q: this.q, categoryId: this.cat, page: p, pageSize: 15 }).subscribe({ next: d => { this.d.set(d); this.loading.set(false); }, error: () => this.loading.set(false) }); }
  toggle(p: ProductCard, key: 'is_available' | 'is_featured') {
    this.api.patch('/admin/products/' + p.product_id, { [key]: !p[key] }).subscribe({ next: () => { p[key] = !p[key]; }, error: e => this.toast.error(errMsg(e)) });
  }
  remove(p: ProductCard) {
    if (!confirm(`Delete "${p.name}"? Products with past orders are archived instead.`)) return;
    this.api.delete<{ archived: boolean }>('/admin/products/' + p.product_id).subscribe({ next: r => { this.toast.show(r.archived ? 'Product archived (it has past orders)' : 'Product deleted'); this.load(this.page); }, error: e => this.toast.error(errMsg(e)) });
  }
}
