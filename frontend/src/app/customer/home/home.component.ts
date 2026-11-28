import { WaitComponent } from '../../shared/wait.component';
import { Component, OnDestroy, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../core/services/api.service';
import { Banner, HomeData } from '../../core/models/models';
import { ProductCardComponent } from '../../shared/product-card.component';
import { StarsComponent } from '../../shared/stars.component';
import { img, unit1 } from '../../shared/util';

@Component({
  selector: 'app-home',
  imports: [WaitComponent, RouterLink, ProductCardComponent, StarsComponent],
  template: `
  @if (!d()) { <app-wait /> } @else {
  <section class="hero"><span class="blob b1"></span><span class="blob b2"></span>
    <div class="container hgrid">
      <div class="copy reveal">
        @if (banner(); as b) {
          <span class="chip">&#10024; {{ d()!.settings['tagline'] || 'Custom printing, delivered' }}</span>
          <h1>{{ b.title }}</h1><p class="lead">{{ b.subtitle }}</p>
          <div class="row"><a class="btn accent lg" [href]="b.link_url || '/products'" (click)="go($event, b)">{{ b.button_text || 'Shop now' }} &rarr;</a><a routerLink="/products" class="btn ghost lg">Browse all</a></div>
          @if (d()!.hero_banners.length > 1) { <div class="dots">@for (x of d()!.hero_banners; track x.banner_id; let i = $index) { <button [class.on]="i === idx()" (click)="idx.set(i)" [attr.aria-label]="'Slide ' + (i + 1)"></button> }</div> }
        }
        <div class="stats">
          @if (d()!.stats.reviews > 0) { <div><strong>{{ d()!.stats.rating_avg }}</strong><app-stars [value]="d()!.stats.rating_avg ?? 0" [size]="14" /><span>{{ d()!.stats.reviews }} reviews</span></div> }
          <div><strong>{{ d()!.stats.delivered_orders }}+</strong><span>Orders delivered</span></div>
          <div><strong>{{ d()!.stats.customers }}+</strong><span>Happy customers</span></div>
        </div>
      </div>
      <div class="tiles">
        @for (p of tiles(); track p.product_id; let i = $index) { <a class="tile" [routerLink]="['/products', p.slug]"><span class="ring"><img [src]="img(p.image_url)" [alt]="p.name" loading="lazy"></span>
          <span class="cap"><strong>{{ p.name }}</strong></span></a> }
      </div>
    </div></section>

  <section class="strip"><div class="container sgrid">@for (t of trust; track t.t) { <div><span>{{ t.i }}</span><div><strong>{{ t.t }}</strong><small>{{ t.d }}</small></div></div> }</div></section>

  <section class="container section"><div class="section-head"><h2>Shop by category</h2><a routerLink="/products">View all &rarr;</a></div>
    <div class="grid cols-cats">@for (c of d()!.categories; track c.category_id) {
      <a class="cat" [routerLink]="['/products']" [queryParams]="{category: c.slug}"><img [src]="img(c.image_url)" [alt]="c.name" loading="lazy"><span class="ov"><strong>{{ c.name }}</strong><small>{{ c.product_count }} {{ c.product_count === 1 ? 'product' : 'products' }}</small></span></a> }</div></section>

  @if (d()!.featured.length) { <section class="container section"><div class="section-head"><h2>Featured products</h2><a routerLink="/products">See all &rarr;</a></div>
    <div class="grid cols-products">@for (p of d()!.featured; track p.product_id) { <app-product-card [p]="p" /> }</div></section> }

  @if (d()!.promo_banners.length) { <section class="container section"><div class="grid cols-2">@for (b of d()!.promo_banners; track b.banner_id; let i = $index) {
    <a class="promo" [class.alt]="i % 2" [href]="b.link_url || '/products'" (click)="go($event, b)"><div><h3>{{ b.title }}</h3><p>{{ b.subtitle }}</p><span class="btn sm accent">{{ b.button_text || 'Explore' }} &rarr;</span></div></a> }</div></section> }

  <section class="how"><div class="container"><h2 class="center">How it works</h2><p class="center muted">From logo to doorstep in four simple steps</p>
    <div class="hgrid4">@for (s of how; track s.t; let i = $index) { <div class="hs"><span class="n">{{ i + 1 }}</span><h3>{{ s.t }}</h3><p class="small muted">{{ s.d }}</p></div> }</div></div></section>

  <section class="container section"><div class="section-head"><h2>Popular printing products</h2><a routerLink="/products" [queryParams]="{sort:'popularity'}">See more &rarr;</a></div>
    <div class="grid cols-products">@for (p of d()!.popular; track p.product_id) { <app-product-card [p]="p" /> }</div></section>

  @if (d()!.testimonials.length) { <section class="container section"><div class="section-head"><h2>Loved by businesses and schools</h2></div>
    <div class="tgrid">@for (t of d()!.testimonials; track $index) { <a class="tcard" [routerLink]="['/products', t.slug]"><app-stars [value]="t.rating" /><p>&ldquo;{{ t.comment }}&rdquo;</p><div class="by"><strong>{{ t.reviewer_name }}</strong>@if (t.is_verified) { <span class="vf">&#10003; Verified</span> }<small>on {{ t.product_name }}</small></div></a> }</div></section> }

  <section class="container section"><div class="section-head"><h2>Latest products</h2><a routerLink="/products" [queryParams]="{sort:'latest'}">See more &rarr;</a></div>
    <div class="grid cols-products">@for (p of d()!.latest; track p.product_id) { <app-product-card [p]="p" /> }</div></section>

  <section class="container section"><div class="cta"><div><h2>Ready to put your logo on it?</h2><p>Upload your logo, preview the design instantly and order from just a few pieces.</p></div><a routerLink="/products" class="btn accent lg">Start designing &rarr;</a></div></section>
  }`,
  styles: [`
  .hero{position:relative;overflow:hidden;background:linear-gradient(135deg,#faf5ff 0%,#fff1f2 55%,#fff7ed 100%);padding:1.6rem 0 1.9rem}
  .blob{position:absolute;border-radius:50%;filter:blur(60px);opacity:.55;pointer-events:none}.b1{width:380px;height:380px;background:#c4b5fd;top:-120px;left:-80px}.b2{width:340px;height:340px;background:#fdba74;bottom:-140px;right:5%}
  .hgrid{position:relative;display:grid;grid-template-columns:minmax(0,520px) 400px;justify-content:center;gap:3.5rem;align-items:center}
  .chip{display:inline-block;background:#fff;border:1px solid #e9d5ff;color:var(--primary);font-weight:600;font-size:.82rem;padding:.35rem .9rem;border-radius:999px;margin-bottom:.7rem;box-shadow:0 4px 12px rgba(124,58,237,.12)}
  h1{font-size:clamp(1.7rem,3.4vw,2.5rem);line-height:1.12;margin-bottom:.6rem;background:linear-gradient(120deg,#1e1b4b 10%,#7c3aed 55%,#ec4899);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
  .lead{font-size:1rem;color:#475569;max-width:480px;margin-bottom:1.1rem}.lg{min-height:46px;padding:.55rem 1.3rem;font-size:.95rem}
  .dots{display:flex;gap:.4rem;margin-top:1.1rem}.dots button{width:26px;height:5px;border-radius:3px;border:0;background:#d8b4fe;padding:0;cursor:pointer}.dots button.on{background:var(--accent)}
  .stats{display:flex;gap:1.6rem;margin-top:1.2rem;flex-wrap:wrap}.stats>div{display:flex;flex-direction:column;gap:.1rem}.stats strong{font-size:1.2rem;color:var(--ink)}.stats span{font-size:.8rem;color:var(--muted)}
  .tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1.1rem 1.4rem;justify-items:center;width:400px}
  .tile{display:flex;flex-direction:column;align-items:center;gap:.55rem;width:100%;color:var(--text);text-decoration:none!important;text-align:center}
  .ring{display:block;width:100%;max-width:170px;aspect-ratio:1/1;border-radius:50%;overflow:hidden;background:linear-gradient(160deg,#f5f3ff,#fff7ed);border:5px solid #fff;box-shadow:0 12px 30px rgba(76,29,149,.2);transition:transform .25s,box-shadow .25s}
  .tile:hover .ring{transform:translateY(-5px) scale(1.03);box-shadow:0 18px 38px rgba(76,29,149,.28)}
  .ring img{width:100%;height:100%;object-fit:cover;transform:scale(1.12)}
  .cap{display:flex;flex-direction:column;min-height:2.4rem}.cap strong{font-size:.84rem;line-height:1.25;color:var(--ink);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.cap span{font-size:.76rem;color:var(--muted)}  .strip{background:#fff;border-block:1px solid #efeaf7}.sgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:1rem;padding-block:1.1rem}.sgrid>div{display:flex;gap:.7rem;align-items:center}.sgrid span{font-size:1.6rem}.sgrid strong{display:block;font-size:.9rem}.sgrid small{color:var(--muted)}
  .cat{position:relative;border-radius:18px;overflow:hidden;display:block;aspect-ratio:1/1;box-shadow:var(--shadow);transition:transform .2s}.cat:hover{transform:translateY(-4px) scale(1.01)}.cat img{width:100%;height:100%;object-fit:cover}
  .ov{position:absolute;inset:auto 0 0 0;padding:1.4rem .8rem .7rem;background:linear-gradient(0deg,rgba(15,23,42,.85),transparent);color:#fff;display:flex;flex-direction:column}.ov strong{color:#fff;font-size:1rem}.ov small{opacity:.85}
  .promo{display:flex;align-items:center;min-height:190px;border-radius:22px;background:linear-gradient(135deg,#5b21b6,#db2777);color:#fff;padding:1.6rem;text-decoration:none!important;position:relative;overflow:hidden;box-shadow:var(--shadow-lg)}.promo.alt{background:linear-gradient(135deg,#ea580c,#e11d48)}
  .promo::after{content:"";position:absolute;right:-60px;top:-60px;width:220px;height:220px;border-radius:50%;background:rgba(255,255,255,.14)}.promo h3{color:#fff;font-size:1.4rem}.promo p{opacity:.92;max-width:420px}
  .how{background:#fff;border-block:1px solid #efeaf7;padding:3rem 0;margin-top:1.5rem}.hgrid4{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:1.4rem;margin-top:1.8rem}.hs{text-align:center;padding:1rem}.n{display:inline-grid;place-items:center;width:52px;height:52px;border-radius:16px;background:var(--grad);color:#fff;font-weight:800;font-size:1.2rem;margin-bottom:.6rem;box-shadow:0 10px 22px rgba(239,68,68,.3)}
  .tgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:1rem}.tcard{display:flex;flex-direction:column;gap:.5rem;background:#fff;border:1px solid #efeaf7;border-radius:18px;padding:1.2rem;color:var(--text);text-decoration:none!important;box-shadow:var(--shadow);transition:transform .2s}.tcard:hover{transform:translateY(-4px)}
  .tcard p{margin:0;flex:1;font-size:.95rem}.by{display:flex;align-items:center;gap:.5rem;flex-wrap:wrap}.by small{color:var(--muted);flex-basis:100%}.vf{background:#dcfce7;color:#166534;font-size:.7rem;font-weight:700;padding:.05rem .45rem;border-radius:5px}
  .cta{display:flex;justify-content:space-between;align-items:center;gap:1.5rem;flex-wrap:wrap;background:linear-gradient(135deg,#1e1b4b,#5b21b6 60%,#be185d);border-radius:26px;padding:2.2rem;color:#fff;box-shadow:var(--shadow-lg)}.cta h2{color:#fff}.cta p{opacity:.9;margin:0}
  @media (max-width: 900px){.hgrid{grid-template-columns:minmax(0,1fr);gap:1.6rem}.tiles{width:100%;max-width:400px;margin:0 auto}}@media (max-width: 520px){.tiles{gap:.8rem .6rem}.ring{max-width:140px}}`]
})
export class HomeComponent implements OnDestroy {
  private api = inject(Api); private router = inject(Router);
  d = signal<HomeData | null>(null); idx = signal(0); img = img; unit1 = unit1;
  private t?: ReturnType<typeof setInterval>;
  trust = [{ i: '\u{1F3A8}', t: 'Free design preview', d: 'Approve before we print' }, { i: '\u{1F4B0}', t: 'Bulk discounts', d: 'Lower price as you order more' }, { i: '\u{1F69A}', t: 'Delivery across India', d: 'Safe, tracked shipping' }, { i: '\u{1F9FE}', t: 'GST invoice', d: 'Prices include all taxes' }];
  how = [{ t: 'Choose a product', d: 'T-shirts, badges, ID cards, gifts and more' }, { t: 'Upload your logo', d: 'Place and preview it on the product instantly' }, { t: 'We print and pack', d: 'Production starts after your design approval' }, { t: 'Delivered to you', d: 'Tracked dispatch, delivery in 4-6 working days' }];
  constructor() {
    this.api.get<HomeData>('/catalog/home').subscribe(h => this.d.set(h));
    this.t = setInterval(() => { const n = this.d()?.hero_banners.length ?? 0; if (n > 1) this.idx.update(i => (i + 1) % n); }, 6000);
  }
  banner(): Banner | null { const b = this.d()?.hero_banners ?? []; return b.length ? b[this.idx() % b.length] : null; }
  tiles() { const d = this.d()!; return (d.featured.length >= 4 ? d.featured : d.popular).slice(0, 4); }
  go(e: Event, b: Banner) { if (b.link_url?.startsWith('/')) { e.preventDefault(); this.router.navigateByUrl(b.link_url); } }
  ngOnDestroy() { clearInterval(this.t); }
}
