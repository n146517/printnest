import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api } from '../core/services/api.service';
import { Category, Paged, ProductCard } from '../core/models/models';
import { ProductCardComponent } from '../shared/product-card.component';
import { PagerComponent } from '../shared/pager.component';

@Component({
  selector: 'app-products',
  imports: [RouterLink, ProductCardComponent, PagerComponent],
  template: `
  <div class="container section">
    <h1>{{ title() }}</h1>
    @if (catDesc()) { <p class="muted">{{ catDesc() }}</p> }
    <div class="bar">
      <div class="pills"><a routerLink="/products" class="pill" [class.on]="!category && !q">All</a>
        @for (c of cats(); track c.slug) { <a [routerLink]="['/products']" [queryParams]="{category: c.slug}" class="pill" [class.on]="category === c.slug">{{ c.name }}</a> }</div>
      <select class="form-control sort" [value]="sort" (change)="setSort($any($event.target).value)" aria-label="Sort products">
        <option value="popularity">Most popular</option><option value="latest">Newest</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option></select>
    </div>
    @if (loading()) { <div class="spinner"></div> }
    @else if (!data()?.items?.length) { <div class="empty card"><h3>No products found</h3><p>Try a different search or category.</p></div> }
    @else {
      <div class="grid cols-products">@for (p of data()!.items; track p.product_id) { <app-product-card [p]="p" /> }</div>
      <app-pager [page]="data()!.page" [size]="data()!.page_size" [total]="data()!.total_count" (go)="goPage($event)" />
    }
  </div>`,
  styles: [`.bar{display:flex;gap:1rem;align-items:center;justify-content:space-between;margin:1rem 0 1.25rem;flex-wrap:wrap}
  .pills{display:flex;gap:.5rem;overflow-x:auto;max-width:100%;padding-bottom:.25rem}.pill{white-space:nowrap;padding:.45rem 1rem;border-radius:999px;border:1px solid var(--border);background:#fff;color:var(--text);font-weight:600;font-size:.9rem;text-decoration:none!important}
  .pill.on{background:#0f172a;color:#fff;border-color:#0f172a}.sort{width:auto;min-width:190px}@media (max-width:560px){.sort{width:100%}}`]
})
export class ProductsComponent {
  private api = inject(Api); private route = inject(ActivatedRoute); private router = inject(Router);
  cats = signal<Category[]>([]); data = signal<Paged<ProductCard> | null>(null); loading = signal(true);
  q = ''; category = ''; sort = 'popularity'; page = 1; title = signal('All Products'); catDesc = signal('');
  constructor() {
    this.api.get<Category[]>('/catalog/categories').subscribe(c => { this.cats.set(c); this.updateTitle(); });
    this.route.queryParamMap.subscribe(p => {
      this.q = p.get('q') ?? ''; this.category = p.get('category') ?? ''; this.sort = p.get('sort') ?? 'popularity'; this.page = Number(p.get('page') ?? 1);
      this.updateTitle(); this.load();
    });
  }
  private updateTitle() {
    const c = this.cats().find(x => x.slug === this.category);
    this.title.set(c ? c.name : this.q ? `Results for "${this.q}"` : 'All Products'); this.catDesc.set(c?.description ?? '');
  }
  load() {
    this.loading.set(true);
    this.api.get<Paged<ProductCard>>('/catalog/products', { q: this.q, category: this.category, sort: this.sort, page: this.page, pageSize: 12 })
      .subscribe({ next: d => { this.data.set(d); this.loading.set(false); }, error: () => this.loading.set(false) });
  }
  setSort(s: string) { this.router.navigate([], { queryParams: { sort: s !== 'popularity' ? s : null, page: null }, queryParamsHandling: 'merge' }); }
  goPage(p: number) { this.router.navigate([], { queryParams: { page: p }, queryParamsHandling: 'merge' }); }
}
