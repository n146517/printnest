import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api } from '../../core/services/api.service';
import { Category, Paged, ProductCard } from '../../core/models/models';
import { ProductCardComponent } from '../../shared/product-card.component';
import { PagerComponent } from '../../shared/pager.component';

@Component({
  selector: 'app-products',
  imports: [RouterLink, ProductCardComponent, PagerComponent],
  template: `
  <section class="phead">
    <div class="container">
      <nav class="crumbs" aria-label="Breadcrumb"><a routerLink="/">Home</a><span>/</span>
        @if (category) { <a routerLink="/products">Products</a><span>/</span><b>{{ title() }}</b> } @else { <b>{{ title() }}</b> }</nav>
      <h1>{{ title() }}</h1>
      @if (catDesc()) { <p class="desc">{{ catDesc() }}</p> }
      @else if (!category && !q) { <p class="desc">Custom printed T-shirts, uniforms, badges, ID cards and corporate gifts. Upload your logo and order from just a few pieces.</p> }
    </div>
  </section>
  <div class="container wrap">
    <div class="bar">
      @if (!category) {
        <div class="pills" role="tablist" aria-label="Categories"><a routerLink="/products" class="pill" [class.on]="!q">All</a>
          @for (c of cats(); track c.slug) { <a [routerLink]="['/products']" [queryParams]="{category: c.slug}" class="pill">{{ c.name }}</a> }</div>
      } @else {
        <div class="count">@if (data()) { <b>{{ data()!.total_count }}</b> {{ data()!.total_count === 1 ? 'product' : 'products' }} }</div>
      }
      <div class="sortbox"><label for="sort">Sort by</label>
        <select id="sort" class="form-control sort" [value]="sort" (change)="setSort($any($event.target).value)">
          <option value="popularity">Most popular</option><option value="latest">Newest</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option></select></div>
    </div>
    @if (loading()) { <div class="grid cols-products">@for (i of [1,2,3,4,5,6,7,8]; track i) { <div class="sk"></div> }</div> }
    @else if (!data()?.items?.length) { <div class="empty card"><h3>No products found</h3><p>Try a different search or category.</p><a routerLink="/products" class="btn sm">View all products</a></div> }
    @else {
      <div class="grid cols-products">@for (p of data()!.items; track p.product_id) { <app-product-card [p]="p" /> }</div>
      <app-pager [page]="data()!.page" [size]="data()!.page_size" [total]="data()!.total_count" (go)="goPage($event)" />
    }
  </div>`,
  styles: [`
  .phead{background:linear-gradient(135deg,#faf5ff 0%,#fff1f2 55%,#fff7ed 100%);border-bottom:1px solid #efeaf7;padding:1.5rem 0 1.6rem}
  .phead h1{margin:.4rem 0 .3rem}.desc{color:#475569;max-width:640px;margin:0}
  .crumbs{display:flex;gap:.45rem;align-items:center;font-size:.85rem;color:var(--muted);flex-wrap:wrap}.crumbs a{color:var(--muted)}.crumbs b{color:var(--ink);font-weight:600}
  .wrap{padding-top:1.25rem;padding-bottom:2rem}
  .bar{display:flex;gap:1rem;align-items:center;justify-content:space-between;margin:0 0 1.25rem;flex-wrap:nowrap}
  .pills{display:flex;gap:.5rem;overflow-x:auto;flex:1;min-width:0;padding:.25rem .1rem;scrollbar-width:none}.pills::-webkit-scrollbar{display:none}
  .pill{white-space:nowrap;padding:.5rem 1.05rem;border-radius:999px;border:1px solid #e5e0f0;background:#fff;color:var(--text);font-weight:600;font-size:.88rem;text-decoration:none!important;transition:all .15s}
  .pill:hover{border-color:#a78bfa;color:var(--primary)}.pill.on{background:var(--ink);color:#fff;border-color:var(--ink);box-shadow:0 6px 14px rgba(15,23,42,.2)}
  .count{color:var(--muted);font-size:.95rem}.count b{color:var(--ink)}
  .sortbox{display:flex;align-items:center;gap:.5rem;flex:none}.sortbox label{margin:0;font-size:.85rem;color:var(--muted);font-weight:500;white-space:nowrap}.sort{width:auto;min-width:180px;min-height:42px}
  .sk{aspect-ratio:3/4;border-radius:16px;background:linear-gradient(90deg,#f1ecf8 25%,#faf7ff 50%,#f1ecf8 75%);background-size:200% 100%;animation:sh 1.2s infinite}@keyframes sh{to{background-position:-200% 0}}
  @media (max-width:640px){.bar{flex-direction:column;align-items:stretch;gap:.6rem}.sortbox{justify-content:space-between}.sort{flex:1;min-width:0}.phead{padding:1.1rem 0 1.2rem}.desc{font-size:.92rem}}`]
})export class ProductsComponent {
  private api = inject(Api); private route = inject(ActivatedRoute); private router = inject(Router);
  cats = signal<Category[]>([]); data = signal<Paged<ProductCard> | null>(null); loading = signal(true);
  q = ''; category = ''; sort = 'popularity'; page = 1; title = signal('All Products'); catDesc = signal('');
  constructor() {
    this.api.getCached<Category[]>('/catalog/categories').subscribe(c => { this.cats.set(c); this.updateTitle(); });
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

